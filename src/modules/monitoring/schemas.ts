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

export const acknowledgeSchema = z.object({
  applicationId: z.uuid(),
  conditionKey: z.string().min(1).max(300),
  note: z.string().trim().min(3, "Say why this can wait").max(500, "Use at most 500 characters"),
  lookAgainOn: z.iso.date("Choose a date"),
});
