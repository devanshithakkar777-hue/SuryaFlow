import "server-only";
import { z } from "zod";
import { formatReference, todayInIndia } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { attentionReasonSchema, describeReasons, type ReasonLine } from "./attention";

const QUEUE_SIZE = 10;
const ACTIVITY_SIZE = 12;

export type OverviewCounts = {
  activeApplications: number;
  needAttention: number;
  pendingReviews: number;
  overdueTasks: number;
};

export async function getOverviewCounts(): Promise<OverviewCounts> {
  const supabase = await createClient();
  const exact = { count: "exact", head: true } as const;
  const [active, attention, reviews, tasks] = await Promise.all([
    supabase.from("applications").select("id", exact).in("status", ["open", "on_hold"]),
    supabase.from("attention_queue").select("application_id", exact),
    supabase.from("documents").select("id", exact).eq("status", "pending_review"),
    supabase
      .from("tasks")
      .select("id", exact)
      .in("status", ["open", "in_progress", "blocked"])
      .lt("due_on", todayInIndia()),
  ]);
  const failed = [active, attention, reviews, tasks].find((result) => result.error);
  if (failed) throw new Error("Could not load the overview counts", { cause: failed.error });
  return {
    activeApplications: active.count ?? 0,
    needAttention: attention.count ?? 0,
    pendingReviews: reviews.count ?? 0,
    overdueTasks: tasks.count ?? 0,
  };
}

export type QueueItem = {
  id: string;
  reference: string;
  customerName: string;
  city: string;
  stage: string;
  owner: string;
  lastProgressAt: string;
  reasons: ReasonLine[];
};

// Postgres reports every view column as nullable, so the shape is checked here.
const queueRowSchema = z.object({
  application_id: z.string(),
  reference_no: z.number(),
  customer_name: z.string(),
  site_city: z.string(),
  stage_label: z.string(),
  owner_name: z.string(),
  last_progress_at: z.string(),
  reasons: z.array(attentionReasonSchema),
});

/** The most urgent applications first: priority, then due date, then the longest without progress. */
export async function listApplicationsNeedingAction(): Promise<QueueItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("attention_queue")
    .select("application_id, reference_no, customer_name, site_city, stage_label, owner_name, last_progress_at, reasons")
    .order("priority")
    .order("earliest_due_on", { nullsFirst: false })
    .order("last_progress_at")
    .limit(QUEUE_SIZE);
  if (error) throw new Error("Could not load the attention queue", { cause: error });

  const today = todayInIndia();
  return z.array(queueRowSchema).parse(data).map((row) => ({
    id: row.application_id,
    reference: formatReference(row.reference_no),
    customerName: row.customer_name,
    city: row.site_city,
    stage: row.stage_label,
    owner: row.owner_name,
    lastProgressAt: row.last_progress_at,
    reasons: describeReasons(row.reasons, today),
  }));
}

const ACTIVITY_VERBS = {
  stage_recorded: "recorded stage",
  document_uploaded: "uploaded",
  document_verified: "verified",
  document_rejected: "rejected",
  task_completed: "completed task",
} as const;

const activityRowSchema = z.object({
  application_id: z.string(),
  at: z.string(),
  actor_id: z.string(),
  kind: z.enum(Object.keys(ACTIVITY_VERBS) as [keyof typeof ACTIVITY_VERBS]),
  detail: z.string(),
});

export type ActivityItem = {
  key: string;
  at: string;
  actor: string;
  action: string;
  detail: string;
  reference: string;
  customerName: string;
};

export async function listRecentActivity(): Promise<ActivityItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("application_activity")
    .select("application_id, at, actor_id, kind, detail")
    .order("at", { ascending: false })
    .limit(ACTIVITY_SIZE);
  if (error) throw new Error("Could not load recent activity", { cause: error });
  const rows = z.array(activityRowSchema).parse(data);
  if (rows.length === 0) return [];

  const [applications, people] = await Promise.all([
    supabase
      .from("applications")
      .select("id, reference_no, customers(full_name)")
      .in("id", [...new Set(rows.map((row) => row.application_id))]),
    supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", [...new Set(rows.map((row) => row.actor_id))]),
  ]);
  if (applications.error) throw new Error("Could not load recent activity", { cause: applications.error });
  if (people.error) throw new Error("Could not load recent activity", { cause: people.error });
  const applicationById = new Map(applications.data.map((application) => [application.id, application]));
  const nameById = new Map(people.data.map((person) => [person.id, person.full_name]));

  return rows.flatMap((row) => {
    const application = applicationById.get(row.application_id);
    if (!application) return [];
    return {
      key: `${row.kind}-${row.application_id}-${row.at}-${row.detail}`,
      at: row.at,
      actor: nameById.get(row.actor_id) ?? "Former member",
      action: ACTIVITY_VERBS[row.kind],
      detail: row.detail,
      reference: formatReference(application.reference_no),
      customerName: application.customers.full_name,
    };
  });
}
