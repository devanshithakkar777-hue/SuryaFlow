import { z } from "zod";

const days = (min: number, max: number) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,3}$/, "Enter a whole number")
    .transform(Number)
    .refine((value) => value >= min && value <= max, `Use ${min} to ${max} days`);

export const monitoringSettingsSchema = z.object({
  inactivityDays: days(1, 90),
  externalWaitDays: days(1, 90),
  documentGraceDays: days(0, 30),
  officialWarningDays: days(1, 14),
});

export const LOAN_EVENT_KINDS = ["applied", "approved", "rejected", "first_payment"] as const;
export const LOAN_SOURCES = ["customer_confirmation", "portal_screenshot", "phone_call", "site_visit", "discom_letter"] as const;
const optionalNote = z.string().trim().max(500, "Use at most 500 characters")
  .refine((value) => value.length === 0 || value.length >= 3, "Use at least 3 characters");

export const loanDateSchema = z.object({
  applicationId: z.uuid(),
  kind: z.enum(LOAN_EVENT_KINDS, "Choose what happened"),
  occurredOn: z.iso.date("Choose a date"),
  source: z.enum(LOAN_SOURCES, "Say how you know"),
  note: optionalNote,
});
export const takeBackSchema = z.object({
  applicationId: z.uuid(),
  kind: z.enum(LOAN_EVENT_KINDS),
  note: z.string().trim().min(3, "Say why the date is wrong").max(500, "Use at most 500 characters"),
});
export const escalateSchema = z.object({
  applicationId: z.uuid(),
  ownerId: z.uuid("Choose an owner"),
  reason: z.string().trim().min(3, "Say what the owner should decide or do").max(500, "Use at most 500 characters"),
  dueOn: z.iso.date("Choose a date").or(z.literal("")),
});

export const acknowledgeSchema = z.object({
  applicationId: z.uuid(),
  conditionKey: z.string().min(1).max(300),
  note: z.string().trim().min(3, "Say why this can wait").max(500, "Use at most 500 characters"),
  lookAgainOn: z.iso.date("Choose a date"),
});
