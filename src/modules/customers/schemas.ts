import { z } from "zod";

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
