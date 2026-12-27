"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { failedForm } from "@/lib/db-error";
import { formText, invalidForm, type FormState } from "@/lib/form-state";
import { createClient } from "@/lib/supabase/server";
import { claimAiUse } from "@/modules/ai-history/limits";
import { describeRefusal } from "@/modules/ai-history/refusal";
import { recordAiOutcome, recordAiRun } from "@/modules/ai-history/record";
import { createGeminiTextModel } from "@/modules/copilot/gemini";
import type { ModelFailure } from "@/modules/copilot/model";
import { estimateCostUsd } from "@/modules/document-intelligence/model";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { getMember } from "@/modules/identity/session";
import { planWording, wordMessage, WORDING_PROMPT_VERSION } from "./ai-wording";
import { checkMessage } from "./message-check";
import { getMessageContext } from "./queries";
import {
  contactPhoneSchema,
  contactSchema,
  followUpSchema,
  recordSentSchema,
  reviewMessageSchema,
  suggestWordingSchema,
  withdrawContactSchema,
  withdrawSentSchema,
} from "./schemas";
import { renderDraft, TEMPLATE_VERSION } from "./templates";

const failure = (message: string): FormState => ({ status: "error", message });

/** The database checks this again. Asking first keeps the case out of reach of other roles. */
async function isOfficeMember() {
  const member = await getMember();
  return member !== null && OFFICE_ROLES.includes(member.role);
}

/** Saves the exact text a person has checked. Nothing is sent. */
export async function saveReviewedMessage(_previous: FormState, form: FormData): Promise<FormState> {
  if (!(await isOfficeMember())) return failure("Only office staff can write to customers.");
  const input = reviewMessageSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error);
  const { customerId, applicationId, category, language, draft, body, aiRunId, aiText } = input.data;

  const context = await getMessageContext(applicationId ? { applicationId } : { customerId });
  if (!context || context.customer.id !== customerId) return failure("That customer or application was not found.");
  const currentDraft = renderDraft(category, language, context.facts);
  if (currentDraft === null) {
    return failure("The record has changed and this message no longer fits it. Reload the page and choose again.");
  }
  if (currentDraft !== draft) {
    return failure("The record changed after this draft was made. Copy any wording you need, then reload the page.");
  }
  const blocking = checkMessage(body, context.facts.contactPhone).filter((problem) => problem.level === "block");
  if (blocking.length > 0) {
    return { ...failure("Change the message first."), fieldErrors: { body: blocking.map(({ text }) => text) } };
  }

  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("save_reviewed_message", {
    p_customer_id: customerId,
    p_application_id: applicationId || undefined,
    p_category: category,
    p_language: language,
    p_template_version: TEMPLATE_VERSION,
    p_body: body,
    p_wording: aiRunId ? "ai" : "template",
  });
  if (error) return failedForm("Save message", error);
  // The message is saved. Losing this note about the AI call must not turn that into an error.
  if (aiRunId) await recordAiOutcome(aiRunId, body === aiText ? "used" : "edited");
  revalidatePath("/", "layout");
  redirect(`/communications/${id}`);
}

const WORDING_FAILED: Record<ModelFailure, string> = {
  not_configured: "AI wording is not set up on this server.",
  key_rejected: "The AI service refused the server's key.",
  rate_limited: "The AI service is busy or its limit is used up. Try again later.",
  unavailable: "The AI service could not be reached.",
  timeout: "The AI service took too long.",
  request_refused: "The AI service did not accept the request.",
  invalid_output: "The AI service returned unusable wording.",
  internal: "The AI wording could not be made.",
  daily_limit: "Your company has used up today's AI limit.",
  not_counted: "AI is not available right now.",
  failed_check: "The AI wording did not match the record, so it is not shown.",
};

export type WordingSuggestion = { ok: true; text: string; runId: string } | { ok: false; message: string };

/** Asks AI to word the recorded facts of one message. Saves only that the call was made, never the text. */
export async function suggestWording(applicationId: string, category: string): Promise<WordingSuggestion> {
  const refuse = (message: string): WordingSuggestion => ({ ok: false, message: `${message} Use the template.` });
  const member = await getMember();
  if (!member || !OFFICE_ROLES.includes(member.role)) return refuse("Only office staff can write to customers.");
  const input = suggestWordingSchema.safeParse({ applicationId, category });
  if (!input.success) return refuse("That application was not found.");
  const context = await getMessageContext({ applicationId: input.data.applicationId });
  const plan = context && planWording(input.data.category, context.facts);
  if (!plan) return refuse("There are not enough recorded facts to word.");
  if (!process.env.GEMINI_API_KEY) return refuse(WORDING_FAILED.not_configured);
  const refusal = await claimAiUse(member.id, "message_wording");
  if (refusal) return { ok: false, message: describeRefusal(refusal, "Use the template.") };

  const model = createGeminiTextModel(process.env.GEMINI_API_KEY, process.env.GEMINI_MODEL || undefined);
  const result = await wordMessage(model, plan);
  if (result.problem) console.info("Message wording refused", result.problem);
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("org_id").eq("id", member.id).maybeSingle();
  const runId =
    profile &&
    (await recordAiRun({
      orgId: profile.org_id,
      feature: "message_wording",
      applicationId: input.data.applicationId,
      requestedBy: member.id,
      provider: model.provider,
      model: model.model,
      promptVersion: WORDING_PROMPT_VERSION,
      errorCode: result.failure,
      durationMs: result.durationMs,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      costUsd: estimateCostUsd(model.model, result.inputTokens, result.outputTokens),
    }));
  if (result.failure || result.text === null) return refuse(WORDING_FAILED[result.failure ?? "internal"]);
  // Every use of AI must be on record, so wording that could not be recorded is not offered.
  if (!runId) return refuse(WORDING_FAILED.internal);
  return { ok: true, text: result.text, runId };
}

/** The person kept the template instead. */
export async function discardWording(runId: string): Promise<void> {
  await recordAiOutcome(runId, "discarded");
}

/** Called after the browser has confirmed the copy. */
export async function recordCopied(messageId: string): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_message_event", { p_message_id: messageId, p_kind: "copied" });
  if (error) return failedForm("Record copy", error);
  revalidatePath("/", "layout");
  return { status: "success" };
}

export async function recordSent(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["channel", "sentOn"]);
  const input = recordSentSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_message_event", {
    p_message_id: input.data.messageId,
    p_kind: "recorded_sent",
    p_channel: input.data.channel,
    p_sent_on: input.data.sentOn,
  });
  if (error) return failedForm("Record message as sent", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: "Recorded as sent by you." };
}

export async function withdrawSent(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["note"]);
  const input = withdrawSentSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_message_event", {
    p_message_id: input.data.messageId,
    p_kind: "sent_withdrawn",
    p_note: input.data.note,
  });
  if (error) return failedForm("Correct sent entry", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: "The entry was corrected." };
}

export async function saveContactPhone(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["contactPhone"]);
  const input = contactPhoneSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_contact_phone", { p_phone: input.data.contactPhone });
  if (error) return failedForm("Save contact number", error, values);
  revalidatePath("/", "layout");
  const message = input.data.contactPhone ? "New messages will show this number." : "New messages will show no number.";
  return { status: "success", message, values };
}

export async function logContact(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["channel", "topic", "contactName", "summary", "contactedOn", "contactedAt"]);
  const input = contactSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);
  const { data } = input;
  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("record_customer_contact", {
    p_customer_id: data.customerId,
    p_application_id: data.applicationId || undefined,
    p_channel: data.channel,
    p_topic: data.topic,
    p_contact_name: data.contactName || undefined,
    p_summary: data.summary,
    p_contacted_on: data.contactedOn,
    p_contacted_at: data.contactedAt || undefined,
  });
  if (error) return failedForm("Save customer contact", error, values);
  revalidatePath("/", "layout");
  redirect(`/communications/contacts/${id}`);
}

export async function withdrawContact(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["reason"]);
  const input = withdrawContactSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);
  const supabase = await createClient();
  const { error } = await supabase.rpc("withdraw_customer_contact", {
    p_contact_id: input.data.contactId,
    p_reason: input.data.reason,
  });
  if (error) return failedForm("Withdraw customer contact", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: "The entry is marked as wrong." };
}

/** Adds a dated task that remembers the message or contact it came from. */
export async function addFollowUp(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["title", "dueOn", "assigneeId"]);
  const input = followUpSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);
  const { data } = input;
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_follow_up", {
    p_title: data.title,
    p_due_on: data.dueOn,
    p_assignee_id: data.assigneeId,
    ...(data.source === "message" ? { p_message_id: data.sourceId } : { p_contact_id: data.sourceId }),
  });
  if (error) return failedForm("Add reminder", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: "Reminder added." };
}
