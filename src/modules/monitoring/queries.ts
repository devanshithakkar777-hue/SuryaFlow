import "server-only";
import { z } from "zod";
import { formatReference, todayInIndia } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { UNFINISHED } from "@/modules/tasks/labels";
import { assessCase, reasonSchema, type Assessment, type ConditionCode } from "./rules";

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
