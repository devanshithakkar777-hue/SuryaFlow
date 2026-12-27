"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { failedForm } from "@/lib/db-error";
import { formText, invalidForm, type FormState } from "@/lib/form-state";
import { createClient } from "@/lib/supabase/server";
import { recheckDocuments } from "@/modules/document-intelligence/recheck";
import { consentSchema, customerNoteSchema, customerSchema, type CustomerInput } from "./schemas";
import { findPossibleDuplicates, type PossibleDuplicate } from "./workspace";

export type CustomerFormState = FormState & { duplicates?: PossibleDuplicate[] };

export async function saveCustomer(_previous: CustomerFormState, form: FormData): Promise<CustomerFormState> {
  const values = formText(form, ["fullName", "phone", "email"]);
  const input = customerSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);
  const { customerId, fullName, phone, email, duplicateConfirmed } = input.data;

  const supabase = await createClient();
  // Families share numbers and names, so a repeat is a question and not an error.
  if (!duplicateConfirmed) {
    let duplicates: PossibleDuplicate[];
    try {
      duplicates = await findPossibleDuplicates(supabase, await changedValues(supabase, input.data));
    } catch (error) {
      console.error("Duplicate check failed", error);
      return { status: "error", message: "That could not be saved. Try again.", values };
    }
    if (duplicates.length > 0) {
      return { status: "error", message: "A customer like this is already saved.", values, duplicates };
    }
  }

  const { data: id, error } = await supabase.rpc("save_customer", {
    p_full_name: fullName,
    p_phone: phone,
    p_email: email,
    p_id: customerId || undefined,
  });
  if (error) return failedForm("Save customer", error, values);

  if (customerId) {
    const live = await supabase
      .from("applications")
      .select("id")
      .eq("customer_id", customerId)
      .in("status", ["open", "on_hold"]);
    if (live.error) console.error("Document check skipped", customerId, live.error.message);
    else await recheckDocuments(live.data.map((application) => application.id));
  }
  revalidatePath("/", "layout");
  if (!customerId) redirect(`/customers/${id}`);
  return { status: "success", message: "Saved." };
}

export async function addCustomerNote(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["body"]);
  const input = customerNoteSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_customer_note", {
    p_id: input.data.noteId,
    p_customer_id: input.data.customerId,
    p_body: input.data.body,
  });
  if (error) return failedForm("Add customer note", error, values);
  revalidatePath(`/customers/${input.data.customerId}`);
  return { status: "success", message: "Note added." };
}

export async function recordConsent(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["purpose", "decision", "method", "decidedOn", "note"]);
  const input = consentSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);
  const { customerId, consentId, purpose, decision, method, decidedOn, note } = input.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_customer_consent", {
    p_id: consentId,
    p_customer_id: customerId,
    p_purpose: purpose,
    p_decision: decision,
    p_decided_on: decidedOn,
    p_method: method,
    p_note: note || undefined,
  });
  if (error) return failedForm("Record consent", error, values);
  revalidatePath(`/customers/${customerId}`);
  return { status: "success", message: "Recorded." };
}

/** For a saved customer only what this edit changes is compared, so a shared number is asked about once. */
async function changedValues(
  supabase: Awaited<ReturnType<typeof createClient>>,
  { customerId, fullName, phone, email }: CustomerInput,
) {
  if (!customerId) return { fullName, phone, email };
  const { data, error } = await supabase
    .from("customers")
    .select("full_name, phone, email")
    .eq("id", customerId)
    .maybeSingle();
  if (error) throw new Error("Could not load the customer", { cause: error });
  return {
    id: customerId,
    fullName: fullName === data?.full_name ? undefined : fullName,
    phone: phone === data?.phone ? undefined : phone,
    email: email === (data?.email ?? "") ? undefined : email,
  };
}
