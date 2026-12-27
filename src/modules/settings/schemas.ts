import { z } from "zod";

const empty = z.literal("");

export const companySchema = z.object({
  name: z.string().trim().min(2, "Enter the company name").max(120, "Use at most 120 characters"),
  address: z.string().trim().pipe(z.union([empty, z.string().min(5, "Enter the full address").max(300, "Use at most 300 characters")])),
  email: z.string().trim().pipe(z.union([empty, z.email("Enter a valid email address").max(254)])),
});

/** An empty field means no target. The official limit is the latest day allowed. */
export function targetSchema(officialDays: number | null) {
  const latest = Math.min(officialDays ?? 365, 365);
  const message =
    officialDays === null ? "Enter whole days from 1 to 365, or leave it empty" : `Enter whole days from 1 to ${latest}, the official limit`;
  return z
    .string()
    .trim()
    .refine((value) => value === "" || (/^\d{1,3}$/.test(value) && Number(value) >= 1 && Number(value) <= latest), message)
    .transform((value) => (value === "" ? null : Number(value)));
}
