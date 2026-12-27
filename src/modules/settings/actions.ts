"use server";

import { revalidatePath } from "next/cache";
import { failedForm } from "@/lib/db-error";
import { formText, invalidForm, type FormState } from "@/lib/form-state";
import { createClient } from "@/lib/supabase/server";
import { getMember } from "@/modules/identity/session";
import { listStageTargets } from "./queries";
import { companySchema, targetSchema } from "./schemas";

export async function saveCompany(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["name", "address", "email"]);
  const input = companySchema.safeParse(values);
  if (!input.success) return invalidForm(input.error, values);
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_company_details", {
    p_name: input.data.name,
    p_address: input.data.address,
    p_email: input.data.email,
  });
  if (error) return failedForm("Save company details", error, values);
  // The name is in the menu of every page.
  revalidatePath("/", "layout");
  return { status: "success", message: "Company details saved.", values };
}

export async function saveTargets(_previous: FormState, form: FormData): Promise<FormState> {
  const member = await getMember();
  if (member?.role !== "owner") return { status: "error", message: "Only an owner can change the targets." };
  const stages = await listStageTargets("PMSG");
  const values = formText(form, stages.map((stage) => stage.code));
  const targets: Record<string, number | null> = {};
  const fieldErrors: Record<string, string[]> = {};
  for (const stage of stages) {
    const days = targetSchema(stage.officialDays).safeParse(values[stage.code]);
    if (days.success) targets[stage.code] = days.data;
    else fieldErrors[stage.code] = [days.error.issues[0].message];
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "Check the highlighted fields.", fieldErrors, values };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_stage_targets", { p_scheme_code: "PMSG", p_targets: targets });
  if (error) return failedForm("Save targets", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: "Targets saved. They apply to all open applications from now on.", values };
}
