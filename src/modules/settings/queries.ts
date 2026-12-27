import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function getCompany() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organisations")
    .select("name, address, email, contact_phone, is_demo, created_at")
    .single();
  if (error) throw new Error("Could not load the company details", { cause: error });
  return data;
}

/** The stages that can have a target of our own, with the scheme version's default and the company's choice. */
export async function listStageTargets(schemeCode: string) {
  const supabase = await createClient();
  const [version, own] = await Promise.all([
    supabase
      .from("scheme_versions")
      .select("scheme_stages(code, label, position, due_from_stage, official_due_days, official_due_non_loan_only, internal_due_days)")
      .eq("scheme_code", schemeCode)
      .eq("is_published", true)
      .order("version", { ascending: false })
      .order("position", { referencedTable: "scheme_stages" })
      .limit(1)
      .maybeSingle(),
    supabase.from("stage_targets").select("stage_code, days"),
  ]);
  if (version.error) throw new Error("Could not load the stages", { cause: version.error });
  if (own.error) throw new Error("Could not load the targets", { cause: own.error });
  const stages = version.data?.scheme_stages ?? [];
  const labels = new Map(stages.map((stage) => [stage.code, stage.label]));
  const chosen = new Map(own.data.map((target) => [target.stage_code, target.days]));
  return stages.flatMap((stage) =>
    stage.due_from_stage === null
      ? []
      : [
          {
            code: stage.code,
            label: stage.label,
            from: labels.get(stage.due_from_stage) ?? stage.due_from_stage,
            officialDays: stage.official_due_days,
            defaultDays: stage.internal_due_days,
            // A stored empty target means that the owner removed it.
            days: chosen.has(stage.code) ? (chosen.get(stage.code) ?? null) : stage.internal_due_days,
          },
        ],
  );
}
export type StageTarget = Awaited<ReturnType<typeof listStageTargets>>[number];

/**
 * Whether the server has a key for the AI provider. It never returns the key or any part of it, and
 * "set up" does not prove that the provider answers, so the page also shows the last real use.
 */
export const isAiSetUp = () => Boolean(process.env.GEMINI_API_KEY?.trim());

/** The latest AI answer and the latest failure recorded for this company. */
export async function getLastAiUse() {
  const supabase = await createClient();
  const latest = (status: "succeeded" | "failed") =>
    supabase
      .from("ai_history")
      .select("created_at, feature")
      .eq("status", status)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
  const [success, failure] = await Promise.all([latest("succeeded"), latest("failed")]);
  const error = success.error ?? failure.error;
  if (error) throw new Error("Could not load the AI history", { cause: error });
  return { success: success.data?.created_at ?? null, failure: failure.data?.created_at ?? null };
}
