import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { addDays, formatReference, todayInIndia } from "@/lib/format";
import type { Database } from "@/lib/supabase/database.types";
import { formatHours } from "@/modules/tasks/history";
import { UNFINISHED } from "@/modules/tasks/labels";
import { assessCase } from "@/modules/monitoring/rules";
import { attentionReasonSchema, summariseAttention, type AttentionSummary } from "./attention";
import type { Scope } from "./scope";

// Definitions in words: docs/product/overview.md. Every query runs with the member's own session.
type Db = SupabaseClient<Database>;

const QUEUE_SIZE = 10;
const UPCOMING_DAYS = 7;
const SHORT_LIST = 6;
const OVERDUE_LIST = 4;
const RECENT_LIST = 5;

export type OverviewCounts = {
  activeApplications: number;
  needAttention: number;
  pendingReviews: number;
  overdueTasks: number;
};

export async function getOverviewCounts(db: Db, { memberId }: Scope): Promise<OverviewCounts> {
  const exact = { count: "exact", head: true } as const;
  // The same views as the Analytics page, so two pages cannot disagree.
  let active = db.from("metric_applications").select("id", exact).is("is_active", true);
  let attention = db.from("metric_applications").select("id", exact).is("needs_attention", true);
  let reviews = db.from("metric_documents").select("id", exact).is("is_current", true).eq("status", "pending_review");
  let overdue = db.from("metric_tasks").select("id", exact).is("is_overdue", true);
  if (memberId) {
    active = active.eq("owner_id", memberId);
    attention = attention.eq("owner_id", memberId);
    reviews = reviews.eq("owner_id", memberId);
    overdue = overdue.eq("assignee_id", memberId);
  }
  const results = await Promise.all([active, attention, reviews, overdue]);
  const failed = results.find((result) => result.error);
  if (failed) throw new Error("Could not load the overview counts", { cause: failed.error });
  const [activeApplications, needAttention, pendingReviews, overdueTasks] = results.map((result) => result.count ?? 0);
  return { activeApplications, needAttention, pendingReviews, overdueTasks };
}

export type QueueItem = {
  id: string;
  reference: string;
  customerName: string;
  city: string;
  stage: string;
  stageCode: string;
  lastProgressAt: string;
  /** The person named on the most urgent reason, or else the application's owner. */
  responsible: string;
} & Omit<AttentionSummary, "responsible">;

// Postgres reports every view column as nullable, so the shape is checked here.
const queueRowSchema = z.object({
  application_id: z.string(),
  reference_no: z.number(),
  customer_name: z.string(),
  site_city: z.string(),
  stage_label: z.string(),
  stage_code: z.string(),
  owner_name: z.string(),
  last_progress_at: z.string(),
  reasons: z.array(attentionReasonSchema).min(1),
});

/** The most urgent applications first: priority, then due date, then the longest without progress. */
export async function listApplicationsNeedingAction(db: Db, { memberId }: Scope): Promise<QueueItem[]> {
  let query = db
    .from("attention_queue")
    .select(
      "application_id, reference_no, customer_name, site_city, stage_label, stage_code, owner_name, last_progress_at, reasons",
    )
    // Cases someone has already noted come last.
    .order("all_acknowledged")
    .order("priority")
    .order("earliest_due_on", { nullsFirst: false })
    .order("last_progress_at")
    .limit(QUEUE_SIZE);
  if (memberId) query = query.eq("owner_id", memberId);
  const { data, error } = await query;
  if (error) throw new Error("Could not load the attention queue", { cause: error });

  const today = todayInIndia();
  return z
    .array(queueRowSchema)
    .parse(data)
    .map((row) => {
      const summary = summariseAttention(row.reasons, { applicationId: row.application_id, today });
      return {
        id: row.application_id,
        reference: formatReference(row.reference_no),
        customerName: row.customer_name,
        city: row.site_city,
        stage: row.stage_label,
        stageCode: row.stage_code,
        lastProgressAt: row.last_progress_at,
        ...summary,
        responsible: summary.responsible ?? row.owner_name,
      };
    });
}

/** Official limits that are near or passed and that nobody has noted, the earliest first. */
export async function listDeadlineAlerts(db: Db, { memberId }: Scope) {
  let query = db
    .from("attention_queue")
    .select("application_id, reference_no, customer_name, reasons")
    .contains("kinds", ["official_deadline"]);
  if (memberId) query = query.eq("owner_id", memberId);
  const { data, error } = await query;
  if (error) throw new Error("Could not load the deadlines", { cause: error });
  const today = todayInIndia();
  return z
    .array(queueRowSchema.pick({ application_id: true, reference_no: true, customer_name: true, reasons: true }))
    .parse(data)
    .flatMap((row) =>
      assessCase(row.reasons, { applicationId: row.application_id, today })
        .conditions.filter((condition) => condition.code === "official_deadline" && !condition.acknowledged)
        .map((condition) => ({
          key: condition.key,
          applicationId: row.application_id,
          reference: formatReference(row.reference_no),
          customerName: row.customer_name,
          text: condition.text,
          dueOn: condition.dueOn,
          daysLeft: condition.dueOn ? Math.round((Date.parse(condition.dueOn) - Date.parse(today)) / 86_400_000) : null,
        })),
    )
    .sort((a, b) => (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999"));
}
export type DeadlineAlert = Awaited<ReturnType<typeof listDeadlineAlerts>>[number];

const recentRowSchema = z.object({
  id: z.string(),
  reference_no: z.number(),
  customer_name: z.string(),
  stage_label: z.string(),
  last_activity_at: z.string(),
});

/** The applications where something was recorded last, whatever it was. One row for each application. */
export async function listRecentlyUpdated(db: Db, { memberId }: Scope) {
  let query = db
    .from("application_worklist")
    .select("id, reference_no, customer_name, stage_label, last_activity_at")
    .not("last_activity_at", "is", null)
    .order("last_activity_at", { ascending: false })
    .order("id")
    .limit(RECENT_LIST);
  if (memberId) query = query.eq("owner_id", memberId);
  const { data, error } = await query;
  if (error) throw new Error("Could not load the recently updated applications", { cause: error });
  return z
    .array(recentRowSchema)
    .parse(data)
    .map((row) => ({
      id: row.id,
      reference: formatReference(row.reference_no),
      customerName: row.customer_name,
      stage: row.stage_label,
      at: row.last_activity_at,
    }));
}
export type RecentApplication = Awaited<ReturnType<typeof listRecentlyUpdated>>[number];

export type PipelineStage = { code: string; label: string; onTrack: number; needAttention: number };

const pipelineRowSchema = z.object({ stage_code: z.string(), needs_attention: z.boolean() });
const PIPELINE_PAGE = 1000;

/** Active applications at each stage, in the order of the stages. */
export async function getPipeline(db: Db, { memberId }: Scope): Promise<PipelineStage[]> {
  const stages = await db.from("scheme_stages").select("code, label").order("position");
  if (stages.error) throw new Error("Could not load the stages", { cause: stages.error });
  const byCode = new Map(stages.data.map((stage) => [stage.code, { ...stage, onTrack: 0, needAttention: 0 }]));
  // One request returns at most 1,000 rows.
  for (let from = 0; ; from += PIPELINE_PAGE) {
    let query = db
      .from("application_list")
      .select("stage_code, needs_attention")
      .in("status", ["open", "on_hold"])
      .order("id")
      .range(from, from + PIPELINE_PAGE - 1);
    if (memberId) query = query.eq("owner_id", memberId);
    const { data, error } = await query;
    if (error) throw new Error("Could not load the pipeline", { cause: error });
    for (const row of z.array(pipelineRowSchema).parse(data)) {
      const stage = byCode.get(row.stage_code);
      if (stage) stage[row.needs_attention ? "needAttention" : "onTrack"] += 1;
    }
    if (data.length < PIPELINE_PAGE) break;
  }
  return [...byCode.values()];
}

/** Unfinished tasks with a due date or a planned visit from today to a week ahead, soonest first. */
export async function listUpcomingTasks(db: Db, { memberId }: Scope) {
  const today = todayInIndia();
  const last = addDays(today, UPCOMING_DAYS);
  const inWeek = (date: string | null): date is string => date !== null && date >= today && date <= last;
  // Sorted and cut here, because the soonest of two dates cannot be sorted on in the request.
  let query = db
    .from("tasks")
    .select(
      `id, title, due_on, visit_on, visit_from, visit_to, status, is_field_task, application_id,
       applications!inner(reference_no, site_city, customers(full_name)),
       assignee:profiles!tasks_org_id_assignee_id_fkey(full_name)`,
      { count: "exact" },
    )
    .in("status", UNFINISHED)
    .or(`and(due_on.gte.${today},due_on.lte.${last}),and(visit_on.gte.${today},visit_on.lte.${last})`)
    .order("id");
  if (memberId) query = query.eq("assignee_id", memberId);
  const { data, error, count } = await query;
  if (error) throw new Error("Could not load the upcoming tasks", { cause: error });
  const tasks = data.map((task) => {
    const due = inWeek(task.due_on) ? task.due_on : null;
    const visitOn = inWeek(task.visit_on) ? task.visit_on : null;
    // On the same day the visit is shown, because it says when to be there.
    const isVisit = visitOn !== null && (due === null || visitOn <= due);
    return {
      id: task.id,
      title: task.title,
      on: (isVisit ? visitOn : due) ?? today,
      visit: isVisit ? { hours: formatHours(task.visit_from, task.visit_to) } : null,
      isFieldTask: task.is_field_task,
      applicationId: task.application_id,
      reference: formatReference(task.applications.reference_no),
      customerName: task.applications.customers.full_name,
      city: task.applications.site_city,
      assignee: task.assignee?.full_name ?? null,
    };
  });
  const orderOf = (task: (typeof tasks)[number]) => `${task.on} ${task.visit?.hours || "24:00"}`;
  tasks.sort((a, b) => orderOf(a).localeCompare(orderOf(b)));
  return { total: count ?? 0, tasks: tasks.slice(0, SHORT_LIST) };
}
export type UpcomingTask = Awaited<ReturnType<typeof listUpcomingTasks>>["tasks"][number];

/** Unfinished tasks past their due date, the longest overdue first. */
export async function listOverdueTasks(db: Db, { memberId }: Scope) {
  let query = db
    .from("tasks")
    .select(
      `id, title, due_on, applications!inner(reference_no, status, customers(full_name)),
       assignee:profiles!tasks_org_id_assignee_id_fkey(full_name)`,
    )
    .in("status", UNFINISHED)
    .in("applications.status", ["open", "on_hold"])
    .lt("due_on", todayInIndia())
    .order("due_on")
    .order("id")
    .limit(OVERDUE_LIST);
  if (memberId) query = query.eq("assignee_id", memberId);
  const { data, error } = await query;
  if (error) throw new Error("Could not load the overdue tasks", { cause: error });
  return data.map((task) => ({
    id: task.id,
    title: task.title,
    dueOn: task.due_on!,
    reference: formatReference(task.applications.reference_no),
    customerName: task.applications.customers.full_name,
    assignee: task.assignee?.full_name ?? null,
  }));
}
export type OverdueTask = Awaited<ReturnType<typeof listOverdueTasks>>[number];

/** Documents waiting for a person, oldest first. */
export async function listOldestReviews(db: Db, { memberId }: Scope) {
  let query = db
    .from("documents")
    .select(
      `id, uploaded_at, application_id, document_types(label),
       applications!documents_org_id_application_id_fkey!inner(reference_no, owner_id, status, customers(full_name))`,
    )
    .eq("status", "pending_review")
    .in("applications.status", ["open", "on_hold"])
    .order("uploaded_at")
    .limit(SHORT_LIST);
  if (memberId) query = query.eq("applications.owner_id", memberId);
  const { data, error } = await query;
  if (error) throw new Error("Could not load the documents to review", { cause: error });
  return data.map((document) => ({
    id: document.id,
    label: document.document_types.label,
    uploadedAt: document.uploaded_at,
    applicationId: document.application_id,
    reference: formatReference(document.applications.reference_no),
    customerName: document.applications.customers.full_name,
  }));
}
export type ReviewItem = Awaited<ReturnType<typeof listOldestReviews>>[number];
