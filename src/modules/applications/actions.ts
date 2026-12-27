"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { failedForm } from "@/lib/db-error";
import { formText, invalidForm, type FormState } from "@/lib/form-state";
import { formatReference } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { recheckDocuments } from "@/modules/document-intelligence/recheck";
import {
  addNoteSchema,
  changeStatusSchema,
  createApplicationSchema,
  DETAIL_FIELDS,
  recordStageSchema,
  removeEquipmentSchema,
  saveEquipmentSchema,
  updateApplicationSchema,
} from "./schemas";

type DbError = { code: string; message: string };

/** Names the live application that already uses this connection, so staff can open it instead. */
async function detailsError(error: DbError, values: Record<string, string>): Promise<FormState> {
  if (error.code !== "23505") return failedForm("Save application", error, values);
  const supabase = await createClient();
  const { data } = await supabase
    .from("applications")
    .select("reference_no, customers(full_name)")
    .eq("utility_code", values.utilityCode)
    .eq("consumer_number", values.consumerNumber.trim().toUpperCase())
    .in("status", ["open", "on_hold"])
    .maybeSingle();
  const existing = data ? `${formatReference(data.reference_no)} for ${data.customers.full_name}` : "Another application";
  return {
    status: "error",
    message: "Check the highlighted fields.",
    fieldErrors: { consumerNumber: [`${existing} already uses this connection`] },
    values,
  };
}

export async function createApplication(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, DETAIL_FIELDS);
  const input = createApplicationSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("create_application", {
    p_customer_id: input.data.customerId,
    // The only scheme in this release. The function pins its newest published version.
    p_scheme_code: "PMSG",
    ...detailArguments(input.data),
  });
  if (error) return detailsError(error, values);
  revalidatePath("/", "layout");
  redirect(`/applications/${id}`);
}

export async function updateApplication(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, DETAIL_FIELDS);
  const input = updateApplicationSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_application", {
    p_id: input.data.applicationId,
    ...detailArguments(input.data),
  });
  if (error) return detailsError(error, values);
  await recheckDocuments([input.data.applicationId]);
  revalidatePath("/", "layout");
  redirect(`/applications/${input.data.applicationId}`);
}

type Details = Omit<ReturnType<typeof createApplicationSchema.parse>, "customerId">;
const detailArguments = (details: Details) => ({
  p_utility_code: details.utilityCode,
  p_consumer_number: details.consumerNumber,
  p_portal_application_no: details.portalApplicationNo,
  p_site_address: details.siteAddress,
  p_site_city: details.siteCity,
  p_site_pincode: details.sitePincode,
  p_capacity_kwp: details.capacityKwp,
  p_financing: details.financing,
  p_owner_id: details.ownerId,
});

export async function recordStage(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["toStageId", "occurredOn", "source", "evidenceDocumentId", "note"]);
  const input = recordStageSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  // Compares the documents with the record as it is now, so an earlier failed check is made good
  // here. If this fails too, the database refuses the stage.
  if (input.data.kind === "advance") await recheckDocuments([input.data.applicationId]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_stage", {
    p_application_id: input.data.applicationId,
    p_expected_stage_id: input.data.expectedStageId,
    p_to_stage_id: input.data.toStageId,
    p_kind: input.data.kind,
    p_occurred_on: input.data.occurredOn,
    p_source: input.data.source,
    p_evidence_document_id: input.data.evidenceDocumentId || undefined,
    p_note: input.data.note,
  });
  if (error) return failedForm("Record stage", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: "Stage recorded." };
}

export async function changeStatus(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["status", "reason", "evidenceDocumentId"]);
  const input = changeStatusSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  if (input.data.status === "completed") await recheckDocuments([input.data.applicationId]);
  const supabase = await createClient();
  const { data: cancelled, error } = await supabase.rpc("set_application_status", {
    p_id: input.data.applicationId,
    p_status: input.data.status,
    p_reason: input.data.reason,
    p_expected_status: input.data.expectedStatus,
    p_evidence_document_id: input.data.evidenceDocumentId || undefined,
  });
  if (error?.code === "23505") {
    return { status: "error", message: "Another live application already uses this connection.", values };
  }
  if (error) return failedForm("Change status", error, values);
  revalidatePath("/", "layout");
  const tasks = cancelled === 1 ? " 1 unfinished task was cancelled." : ` ${cancelled} unfinished tasks were cancelled.`;
  return { status: "success", message: `Status changed.${cancelled > 0 ? tasks : ""}` };
}

export async function addNote(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["body"]);
  const input = addNoteSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const supabase = await createClient();
  const { error } = await supabase.rpc("add_application_note", {
    p_id: input.data.noteId,
    p_application_id: input.data.applicationId,
    p_body: input.data.body,
  });
  if (error) return failedForm("Add note", error, values);
  revalidatePath(`/applications/${input.data.applicationId}`);
  return { status: "success", message: "Note added." };
}

export async function saveEquipment(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["kind", "make", "model", "quantity", "serialNumbers"]);
  const input = saveEquipmentSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_equipment", {
    p_id: input.data.equipmentId,
    p_application_id: input.data.applicationId,
    p_kind: input.data.kind,
    p_make: input.data.make,
    p_model: input.data.model,
    p_quantity: input.data.quantity,
    p_serial_numbers: input.data.serialNumbers,
    p_expected_updated_at: input.data.expectedUpdatedAt || undefined,
  });
  if (error) return failedForm("Save equipment", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: "Equipment saved." };
}

export async function removeEquipment(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["reason"]);
  const input = removeEquipmentSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_equipment", { p_id: input.data.equipmentId, p_reason: input.data.reason });
  if (error) return failedForm("Remove equipment", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: "Entry removed." };
}
