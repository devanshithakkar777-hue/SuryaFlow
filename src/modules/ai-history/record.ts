import "server-only";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const code = z.string().regex(/^[a-z][a-z_]{1,39}$/);
const tokens = z.int().nonnegative().nullable();
const runSchema = z.strictObject({
  orgId: z.uuid(),
  /** Which feature used AI, such as customer_draft. */
  feature: z.string().regex(/^[a-z][a-z_]{2,39}$/),
  applicationId: z.uuid().nullable(),
  requestedBy: z.uuid(),
  provider: z.string().max(40),
  model: z.string().max(80),
  promptVersion: z.string().max(40),
  /** A short code when the call failed, never the provider's message. */
  errorCode: code.nullable(),
  durationMs: z.number().nonnegative(),
  inputTokens: tokens,
  outputTokens: tokens,
  /** An estimate from list prices, or null when the price is not known. */
  costUsd: z.number().nonnegative().nullable(),
});
export type AiRun = z.input<typeof runSchema>;

/**
 * Records one finished AI call, whether it worked or not. It takes no text, so nothing a person
 * wrote can end up here. Take orgId and requestedBy from the session, never from a request.
 * A failure to record never breaks the feature: it returns null.
 */
export async function recordAiRun(input: AiRun): Promise<string | null> {
  const parsed = runSchema.safeParse(input);
  if (!parsed.success) {
    console.error("AI run not recorded: invalid", parsed.error.issues.map((issue) => issue.path.join(".")).join(", "));
    return null;
  }
  const run = parsed.data;
  const { data, error } = await createAdminClient()
    .from("ai_runs")
    .insert({
      org_id: run.orgId,
      feature: run.feature,
      application_id: run.applicationId,
      requested_by: run.requestedBy,
      provider: run.provider,
      model: run.model,
      prompt_version: run.promptVersion,
      status: run.errorCode ? "failed" : "succeeded",
      error_code: run.errorCode,
      duration_ms: Math.round(run.durationMs),
      input_tokens: run.inputTokens,
      output_tokens: run.outputTokens,
      cost_usd: run.costUsd,
    })
    .select("id")
    .single();
  if (error) {
    console.error("AI run not recorded", error.code);
    return null;
  }
  return data.id;
}

export type AiOutcome = "used" | "edited" | "discarded";

/** What the signed-in office member did with a result. The first decision stands. */
export async function recordAiOutcome(runId: string, outcome: AiOutcome): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_ai_outcome", { p_run_id: runId, p_outcome: outcome });
  return !error;
}
