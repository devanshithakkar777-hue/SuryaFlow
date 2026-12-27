import "server-only";
import { z } from "zod";
import { formatReference, todayInIndia } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { UNFINISHED } from "@/modules/tasks/labels";
import { loanStepSchema } from "./loan";
import { assessCase, CONDITION_CODES, reasonSchema, type Assessment, type ConditionCode } from "./rules";

export const MONITORING_PAGE_SIZE = 20;

export const VIEWS = ["act", "blocked", "aside"] as const;
export type MonitoringFilters = {
  /** act: something still needs a person. blocked: only blocked cases. aside: every reason was set aside. */
  view: (typeof VIEWS)[number];
  reason: ConditionCode | "";
  responsibleId: string;
  stage: string;
  page: number;
};

export type MonitoredCase = {
  id: string;
  reference: string;
  customerName: string;
  city: string;
  stage: string;
  onHold: boolean;
  daysWithoutProgress: number;
  assessment: Assessment;
  /** Titles of unfinished tasks, so the same task is not created twice. */
  taskTitles: string[];
};

// Postgres reports every view column as nullable, so the shape is checked here.
const rowSchema = z.object({
  application_id: z.string(),
  reference_no: z.number(),
  customer_name: z.string(),
  site_city: z.string(),
  stage_label: z.string(),
  status: z.string(),
  days_without_progress: z.number(),
  reasons: z.array(reasonSchema),
});
const COLUMNS =
  "application_id, reference_no, customer_name, site_city, stage_label, status, days_without_progress, reasons";

export async function listMonitoredCases(filters: MonitoringFilters) {
  const supabase = await createClient();
  const from = (filters.page - 1) * MONITORING_PAGE_SIZE;
  let query = supabase
    .from("attention_queue")
    .select(COLUMNS, { count: "exact" })
    .order("priority")
    .order("earliest_due_on", { nullsFirst: false })
    .order("last_progress_at")
    .order("application_id")
    .range(from, from + MONITORING_PAGE_SIZE - 1);
  query = query.is("all_acknowledged", filters.view === "aside");
  if (filters.view === "blocked") query = query.eq("state", "blocked");
  if (filters.reason) query = query.contains("kinds", [filters.reason]);
  if (filters.responsibleId) query = query.contains("responsible_ids", [filters.responsibleId]);
  if (filters.stage) query = query.eq("stage_code", filters.stage);
  const { data, error, count } = await query;
  // PGRST103: the page is past the end, for example after a filter change.
  if (error && error.code !== "PGRST103") throw new Error("Could not load the monitored cases", { cause: error });

  const rows = z.array(rowSchema).parse(data ?? []);
  const titles = new Map<string, string[]>();
  if (rows.length > 0) {
    const tasks = await supabase
      .from("tasks")
      .select("application_id, title")
      .in("application_id", rows.map((row) => row.application_id))
      .in("status", UNFINISHED);
    if (tasks.error) throw new Error("Could not load the tasks", { cause: tasks.error });
    for (const task of tasks.data) titles.set(task.application_id, [...(titles.get(task.application_id) ?? []), task.title]);
  }
  const today = todayInIndia();
  const cases = rows.map(
    (row): MonitoredCase => ({
      id: row.application_id,
      reference: formatReference(row.reference_no),
      customerName: row.customer_name,
      city: row.site_city,
      stage: row.stage_label,
      onHold: row.status === "on_hold",
      daysWithoutProgress: row.days_without_progress,
      assessment: assessCase(row.reasons, { applicationId: row.application_id, today }),
      taskTitles: titles.get(row.application_id) ?? [],
    }),
  );
  return { cases, total: count ?? 0 };
}

export async function getMonitoringCounts() {
  const supabase = await createClient();
  const exact = { count: "exact", head: true } as const;
  const results = await Promise.all([
    supabase.from("attention_queue").select("application_id", exact).is("all_acknowledged", false),
    supabase.from("attention_queue").select("application_id", exact).is("all_acknowledged", false).eq("state", "blocked"),
    supabase.from("attention_queue").select("application_id", exact).is("all_acknowledged", true),
    supabase.from("application_list").select("id", exact).eq("attention_state", "on_track"),
  ]);
  const failed = results.find((result) => result.error);
  if (failed) throw new Error("Could not load the monitoring counts", { cause: failed.error });
  const [act, blocked, aside, onTrack] = results.map((result) => result.count ?? 0);
  return { act, blocked, aside, onTrack };
}

/** One case the member may see, or null. Row-level security decides. */
export async function getAssessment(applicationId: string): Promise<{ orgId: string; assessment: Assessment } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("attention_queue")
    .select("org_id, reasons")
    .eq("application_id", applicationId)
    .maybeSingle();
  if (error) throw new Error("Could not load the case", { cause: error });
  if (!data) return null;
  return {
    orgId: z.string().parse(data.org_id),
    assessment: assessCase(z.array(reasonSchema).parse(data.reasons), { applicationId, today: todayInIndia() }),
  };
}

export async function getMonitoringSettings() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organisations")
    .select("inactivity_threshold_days, external_wait_threshold_days, document_grace_days, official_warning_days")
    .single();
  if (error) throw new Error("Could not load the monitoring settings", { cause: error });
  return data;
}

export async function getLoan(applicationId: string) {
  const supabase = await createClient();
  const [steps, dates, events] = await Promise.all([
    supabase
      .from("loan_steps")
      .select("code, label, official_days, internal_days, source_note, starts_on, done_on, is_done")
      .eq("application_id", applicationId),
    supabase
      .from("application_loans")
      .select("applied_on, approved_on, rejected_on, first_payment_on")
      .eq("application_id", applicationId)
      .maybeSingle(),
    supabase
      .from("loan_events")
      .select("id, kind, occurred_on, source, note, recorded_at, profiles!loan_events_org_id_recorded_by_fkey(full_name)")
      .eq("application_id", applicationId)
      .order("recorded_at", { ascending: false }),
  ]);
  const error = steps.error ?? dates.error ?? events.error;
  if (error) throw new Error("Could not load the loan dates", { cause: error });
  return { steps: z.array(loanStepSchema).parse(steps.data), dates: dates.data, events: events.data ?? [] };
}

export async function getEscalations(applicationId: string) {
  const supabase = await createClient();
  const [past, owners] = await Promise.all([
    supabase
      .from("escalations")
      .select(
        "id, reason, escalated_at, tasks(status, completion_note), to:profiles!escalations_org_id_escalated_to_fkey(full_name), by:profiles!escalations_org_id_escalated_by_fkey(full_name)",
      )
      .eq("application_id", applicationId)
      .order("escalated_at", { ascending: false }),
    supabase.from("profiles").select("id, full_name").eq("role", "owner").eq("is_active", true).order("full_name"),
  ]);
  const error = past.error ?? owners.error;
  if (error) throw new Error("Could not load the escalations", { cause: error });
  return { past: past.data ?? [], owners: owners.data ?? [] };
}

export const HISTORY_PAGE_SIZE = 25;
export const HISTORY_VIEWS = ["all", "open", "gone"] as const;
export type HistoryFilters = {
  view: (typeof HISTORY_VIEWS)[number];
  reason: ConditionCode | "";
  applicationId?: string;
  page: number;
};
const historySchema = z.object({
  id: z.number(),
  application_id: z.string(),
  kind: z.enum(CONDITION_CODES),
  detail: z.string(),
  appeared_at: z.string(),
  noticed_at: z.string(),
  cleared_at: z.string().nullable(),
  cleared_status: z.string().nullable(),
  reference_no: z.number(),
  customer_name: z.string(),
});
export type LoggedReason = z.infer<typeof historySchema>;

/** Brings the log up to today first, because time alone can start a reason. */
export async function listReasonHistory(filters: HistoryFilters, pageSize = HISTORY_PAGE_SIZE) {
  const supabase = await createClient();
  await refreshReasonLog();
  const from = (filters.page - 1) * pageSize;
  let query = supabase
    .from("attention_history")
    .select(Object.keys(historySchema.shape).join(", "), { count: "exact" })
    .order("appeared_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + pageSize - 1);
  if (filters.view === "open") query = query.is("cleared_at", null);
  if (filters.view === "gone") query = query.not("cleared_at", "is", null);
  if (filters.reason) query = query.eq("kind", filters.reason);
  if (filters.applicationId) query = query.eq("application_id", filters.applicationId);
  const { data, error, count } = await query;
  if (error && error.code !== "PGRST103") throw new Error("Could not load the history of reasons", { cause: error });
  return { items: z.array(historySchema).parse(data ?? []), total: count ?? 0 };
}

/** The history is a by-product. If it cannot be written now, the page still opens. */
export async function refreshReasonLog(): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("refresh_attention_log");
  if (error) console.error("Refresh the reason log:", error.code);
}
