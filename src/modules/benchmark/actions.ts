"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { PROMPT_VERSION } from "@/modules/document-intelligence/prompt";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { getMember } from "@/modules/identity/session";
import { DATASET_VERSION, loadDataset } from "./dataset";
import { nextSequenceNo } from "./queries";
import { FAMILIARITY, slotFor } from "./schedule";
import { scoreCase, submissionSchema, type CaseScore } from "./scoring";

const trialSchema = z.object({
  sequenceNo: z.int().positive(),
  familiarity: z.enum(FAMILIARITY),
  startedAt: z.iso.datetime(),
  humanMs: z.int().nonnegative(),
  final: submissionSchema,
  ai: z
    .object({
      submission: submissionSchema,
      ms: z.int().nonnegative(),
      costUsd: z.number().nonnegative().nullable(),
      model: z.string().max(80),
      failedDocuments: z.int().nonnegative(),
    })
    .nullable(),
});
export type TrialInput = z.infer<typeof trialSchema>;
export type TrialResult = { score: CaseScore } | { error: string };

/** Saves one timed case and only then tells the participant how it went. */
export async function submitTrial(input: unknown): Promise<TrialResult> {
  const member = await getMember();
  if (!member || !OFFICE_ROLES.includes(member.role)) return { error: "Sign in again as an office member." };
  const parsed = trialSchema.safeParse(input);
  if (!parsed.success) return { error: "The result was not valid and has not been saved." };
  const trial = parsed.data;

  const slot = slotFor(trial.sequenceNo);
  if ((await nextSequenceNo(member.fullName)) !== trial.sequenceNo) {
    return { error: "This case was already submitted. Go back to the evaluation page." };
  }
  if ((slot.method === "assisted") !== (trial.ai !== null)) return { error: "The result does not match its method." };
  const item = (await loadDataset()).cases.find((candidate) => candidate.code === slot.caseCode);
  if (!item) return { error: "Unknown case." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("record_benchmark_trial", {
    p_trial: {
      dataset_version: DATASET_VERSION,
      case_code: slot.caseCode,
      method: slot.method,
      participant: member.fullName,
      familiarity: trial.familiarity,
      sequence_no: trial.sequenceNo,
      started_at: trial.startedAt,
      human_ms: trial.humanMs,
      ai_ms: trial.ai?.ms ?? 0,
      cost_usd: trial.ai?.costUsd ?? null,
      model: trial.ai?.model ?? null,
      prompt_version: trial.ai ? PROMPT_VERSION : null,
      submitted: {
        final: trial.final,
        ai: trial.ai?.submission ?? null,
        failedDocuments: trial.ai?.failedDocuments ?? 0,
      },
    },
  });
  if (error) {
    console.error("Save trial failed", error.code, error.message);
    return { error: "The result could not be saved. Submit again; the recorded time does not change." };
  }
  revalidatePath("/evaluation");
  return { score: scoreCase(item, trial.final) };
}
