"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { failedForm } from "@/lib/db-error";
import { formText, invalidForm, type FormState } from "@/lib/form-state";
import { todayInIndia } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { recordAiRun } from "@/modules/ai-history/record";
import { estimateCostUsd } from "@/modules/document-intelligence/model";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { getMember } from "@/modules/identity/session";
import { EXPLANATION_PROMPT_VERSION, explainWithModel, type Explanation } from "./ai-explanation";
import { createExplanationModel } from "./gemini";
import { getAssessment } from "./queries";
import { acknowledgeSchema, escalateSchema, loanDateSchema, monitoringSettingsSchema, takeBackSchema } from "./schemas";

export async function saveMonitoringSettings(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["inactivityDays", "externalWaitDays", "documentGraceDays", "officialWarningDays"]);
  const input = monitoringSettingsSchema.safeParse(values);
  if (!input.success) return invalidForm(input.error, values);

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_monitoring_settings", {
    p_inactivity_days: input.data.inactivityDays,
    p_external_wait_days: input.data.externalWaitDays,
    p_document_grace_days: input.data.documentGraceDays,
    p_official_warning_days: input.data.officialWarningDays,
  });
  if (error) return failedForm("Save monitoring settings", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: "Saved. The new limits apply now." };
}

export async function acknowledgeCondition(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["note", "lookAgainOn"]);
  const input = acknowledgeSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const supabase = await createClient();
  const { error } = await supabase.rpc("acknowledge_attention", {
    p_application_id: input.data.applicationId,
    p_condition_key: input.data.conditionKey,
    p_note: input.data.note,
    p_look_again_on: input.data.lookAgainOn,
  });
  if (error) return failedForm("Set a reason aside", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: "Set aside. It comes back on that date, or sooner if something changes." };
}

export async function recordLoanDate(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["kind", "occurredOn", "source", "note"]);
  const input = loanDateSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const supabase = await createClient();
  const { error } = await supabase.rpc("record_loan_event", {
    p_application_id: input.data.applicationId,
    p_kind: input.data.kind,
    p_occurred_on: input.data.occurredOn,
    p_source: input.data.source,
    p_note: input.data.note || undefined,
  });
  if (error) return failedForm("Record a loan date", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: "Date recorded." };
}

/** A wrong date stays in the history. An entry without a date makes it no longer count. */
export async function takeBackLoanDate(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["note"]);
  const input = takeBackSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const supabase = await createClient();
  const { error } = await supabase.rpc("record_loan_event", {
    p_application_id: input.data.applicationId,
    p_kind: input.data.kind,
    // The generated type does not know that the date may be empty.
    p_occurred_on: null as unknown as string,
    p_source: "customer_confirmation",
    p_note: input.data.note,
  });
  if (error) return failedForm("Take back a loan date", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: "The date no longer counts." };
}

export async function escalateApplication(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["ownerId", "reason", "dueOn"]);
  const input = escalateSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const supabase = await createClient();
  const { error } = await supabase.rpc("escalate_application", {
    p_application_id: input.data.applicationId,
    p_to: input.data.ownerId,
    p_reason: input.data.reason,
    p_due_on: input.data.dueOn || undefined,
  });
  if (error) return failedForm("Escalate an application", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: "Escalated. The owner has a task for it." };
}

const SUMMARY_WINDOW_MS = 5 * 60_000;
const MAX_SUMMARIES = 20;
/** AI summaries per member in this server process. Enough to stop a stuck page from using up the quota. */
const summaries = new Map<string, number[]>();
function maySummarise(memberId: string): boolean {
  const recent = (summaries.get(memberId) ?? []).filter((time) => time > Date.now() - SUMMARY_WINDOW_MS);
  const allowed = recent.length < MAX_SUMMARIES;
  summaries.set(memberId, allowed ? [...recent, Date.now()] : recent);
  return allowed;
}

/** One case in plain words. Reads only what this member may see, and changes nothing. */
export async function summariseCase(applicationId: string): Promise<Pick<Explanation, "text" | "source"> | null> {
  const member = await getMember();
  const id = z.uuid().safeParse(applicationId);
  if (!member || !OFFICE_ROLES.includes(member.role) || !id.success) return null;
  const found = await getAssessment(id.data);
  if (!found) return null;
  const model = maySummarise(member.id)
    ? createExplanationModel(process.env.GEMINI_API_KEY, process.env.GEMINI_MODEL || undefined)
    : null;
  const { text, source, fallbackReason, run } = await explainWithModel(found.assessment, todayInIndia(), model);
  if (model && run) {
    const { inputTokens, outputTokens } = run;
    await recordAiRun({
      orgId: found.orgId,
      feature: "case_explanation",
      applicationId: id.data,
      requestedBy: member.id,
      provider: model.provider,
      model: model.model,
      promptVersion: EXPLANATION_PROMPT_VERSION,
      errorCode: fallbackReason,
      ...run,
      costUsd: inputTokens === null || outputTokens === null ? null : estimateCostUsd(model.model, inputTokens, outputTokens),
    });
  }
  return { text, source };
}
