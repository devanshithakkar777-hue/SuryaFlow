"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { failedForm } from "@/lib/db-error";
import { formText, invalidForm, type FormState } from "@/lib/form-state";
import { createClient } from "@/lib/supabase/server";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { getMember } from "@/modules/identity/session";
import { LANGUAGE_LABELS, UNREVIEWED_LANGUAGES } from "./labels";
import { checkMessage } from "./message-check";
import { getMessageContext } from "./queries";
import { contactPhoneSchema, recordSentSchema, reviewMessageSchema, withdrawSentSchema } from "./schemas";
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
  const { customerId, applicationId, category, language, draft, body, languageChecked } = input.data;

  if (UNREVIEWED_LANGUAGES.includes(language) && !languageChecked) {
    const message = `Confirm that you read ${LANGUAGE_LABELS[language]} and checked this text`;
    return { ...failure("Check the highlighted fields."), fieldErrors: { languageChecked: [message] } };
  }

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
  });
  if (error) return failedForm("Save message", error);
  revalidatePath("/", "layout");
  redirect(`/communications/${id}`);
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
