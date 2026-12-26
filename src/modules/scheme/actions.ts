"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { failedForm } from "@/lib/db-error";
import { formText, invalidForm, type FormState } from "@/lib/form-state";
import { todayInIndia } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { INTAKE_LABELS, type IntakeStatus } from "./labels";

const intakeSchema = z
  .object({
    schemeCode: z.string().min(1),
    status: z.enum(Object.keys(INTAKE_LABELS) as [IntakeStatus, ...IntakeStatus[]], "Choose a status"),
    effectiveOn: z.iso.date("Enter a date"),
    sourceTitle: z.string().trim().min(3, "Say where you saw this").max(300, "Use at most 300 characters"),
    sourceUrl: z.union([z.literal(""), z.url({ protocol: /^https$/, error: "Enter a link that starts with https://" })]),
    official: z.literal("on").optional(),
    note: z.string().trim().max(500, "Use at most 500 characters"),
  })
  .refine((value) => !value.status.startsWith("observed") || value.effectiveOn <= todayInIndia(), {
    path: ["effectiveOn"],
    message: "Something you saw cannot be dated in the future",
  });

export async function recordIntakeStatus(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["status", "effectiveOn", "sourceTitle", "sourceUrl", "official", "note"]);
  const input = intakeSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const supabase = await createClient();
  const { error } = await supabase.rpc("record_intake_status", {
    p_scheme_code: input.data.schemeCode,
    p_status: input.data.status,
    p_effective_on: input.data.effectiveOn,
    p_source_title: input.data.sourceTitle,
    p_source_url: input.data.sourceUrl,
    p_is_primary_source: input.data.official === "on",
    p_note: input.data.note,
  });
  if (error) return failedForm("Record scheme status", error, values);
  revalidatePath("/settings/scheme");
  return { status: "success", message: "Recorded." };
}
