import { z } from "zod";
import { todayInIndia } from "@/lib/format";
import { keysOf } from "@/modules/applications/labels";
import { CONSENT_DECISION_LABELS, CONSENT_METHOD_LABELS, CONSENT_PURPOSE_LABELS } from "./labels";

export const customerSchema = z.object({
  customerId: z.union([z.uuid(), z.literal("")]),
  fullName: z.string().trim().min(2, "Enter the customer's name").max(160, "Use a shorter name"),
  phone: z
    .string()
    .transform((value) => value.replace(/[\s-]/g, "").replace(/^(\+91|91(?=\d{10}$)|0(?=\d{10}$))/, ""))
    .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a 10-digit Indian mobile number")),
  email: z.union([z.literal(""), z.email("Enter a valid email address, or leave it empty")]),
  duplicateConfirmed: z.literal("on").optional(),
});
export type CustomerInput = z.infer<typeof customerSchema>;

export const customerNoteSchema = z.object({
  customerId: z.uuid(),
  noteId: z.uuid(),
  body: z.string().trim().min(2, "Write the note").max(2000, "Use at most 2000 characters"),
});

export const consentSchema = z.object({
  customerId: z.uuid(),
  consentId: z.uuid(),
  purpose: z.enum(keysOf(CONSENT_PURPOSE_LABELS), "Choose what it is about"),
  decision: z.enum(keysOf(CONSENT_DECISION_LABELS), "Choose what they decided"),
  method: z.enum(keysOf(CONSENT_METHOD_LABELS), "Choose how they told you"),
  decidedOn: z.iso.date("Enter the day").refine((day) => day <= todayInIndia(), "The day cannot be in the future"),
  note: z.union([z.literal(""), z.string().trim().min(2, "Write a little more").max(500, "Use at most 500 characters")]),
});
