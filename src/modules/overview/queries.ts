import "server-only";
import { z } from "zod";
import { formatReference, todayInIndia } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { attentionReasonSchema, describeReasons, type ReasonLine } from "./attention";

const QUEUE_SIZE = 10;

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
    .select(
      "application_id, reference_no, customer_name, site_city, stage_label, owner_name, last_progress_at, reasons",
    )
    .order("priority")
    .order("earliest_due_on", { nullsFirst: false })
    .order("last_progress_at")
    .limit(QUEUE_SIZE);
  if (error) throw new Error("Could not load the attention queue", { cause: error });

  const today = todayInIndia();
  return z
    .array(queueRowSchema)
    .parse(data)
    .map((row) => ({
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

export type PipelineStage = { code: string; label: string; onTrack: number; needAttention: number };

const pipelineRowSchema = z.object({ stage_code: z.string(), needs_attention: z.boolean() });
const PIPELINE_PAGE = 1000;

/** Live applications at each stage, in the order of the stages. */
export async function getPipeline(): Promise<PipelineStage[]> {
  const supabase = await createClient();
  const stages = await supabase.from("scheme_stages").select("code, label").order("position");
  if (stages.error) throw new Error("Could not load the stages", { cause: stages.error });
  const byCode = new Map(stages.data.map((stage) => [stage.code, { ...stage, onTrack: 0, needAttention: 0 }]));
  // One request returns at most 1,000 rows.
  for (let from = 0; ; from += PIPELINE_PAGE) {
    const { data, error } = await supabase
      .from("application_list")
      .select("stage_code, needs_attention")
      .in("status", ["open", "on_hold"])
      .order("id")
      .range(from, from + PIPELINE_PAGE - 1);
    if (error) throw new Error("Could not load the pipeline", { cause: error });
    for (const row of z.array(pipelineRowSchema).parse(data)) {
      const stage = byCode.get(row.stage_code);
      if (stage) stage[row.needs_attention ? "needAttention" : "onTrack"] += 1;
    }
    if (data.length < PIPELINE_PAGE) break;
  }
  return [...byCode.values()];
}
