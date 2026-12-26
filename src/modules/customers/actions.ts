"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { failedForm } from "@/lib/db-error";
import { formText, invalidForm, type FormState } from "@/lib/form-state";
import { createClient } from "@/lib/supabase/server";
import { recheckDocuments } from "@/modules/document-intelligence/recheck";
import { customerSchema } from "./schemas";

export type CustomerFormState = FormState & { samePhone?: boolean };

export async function saveCustomer(_previous: CustomerFormState, form: FormData): Promise<CustomerFormState> {
  const values = formText(form, ["fullName", "phone", "email"]);
  const input = customerSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);
  const { customerId, fullName, phone, email, samePhoneConfirmed } = input.data;

  const supabase = await createClient();
  // Families share numbers, so a repeat is a question and not an error.
  if (!samePhoneConfirmed) {
    let query = supabase.from("customers").select("full_name").eq("phone", phone).limit(3);
    if (customerId) query = query.neq("id", customerId);
    const { data, error } = await query;
    if (error) return failedForm("Check customer phone", error, values);
    if (data.length > 0) {
      const names = data.map((customer) => customer.full_name).join(", ");
      return { status: "error", message: `This number is already saved for ${names}.`, values, samePhone: true };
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
