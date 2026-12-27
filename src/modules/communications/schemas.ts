import { z } from "zod";
import { todayInIndia } from "@/lib/format";
import { keysOf } from "@/modules/applications/labels";
import { CATEGORY_LABELS, CHANNEL_LABELS, LANGUAGE_LABELS, OFFERED_LANGUAGES } from "./labels";

/** Browsers submit text with Windows line ends. */
const messageText = z.string().transform((value) => value.replace(/\r\n?/g, "\n").trim());

export const reviewMessageSchema = z.object({
  customerId: z.uuid(),
  applicationId: z.union([z.uuid(), z.literal("")]),
  category: z.enum(keysOf(CATEGORY_LABELS)),
  language: z
    .enum(keysOf(LANGUAGE_LABELS))
    .refine((value) => OFFERED_LANGUAGES.includes(value), "This language is not available yet"),
  /** The draft the reviewer started from, to notice when the record has changed since. */
  draft: messageText,
  body: messageText.pipe(
    z.string().min(20, "Write at least 20 characters").max(2000, "Use at most 2,000 characters"),
  ),
  reviewed: z.literal("on", "Confirm that you have checked the message"),
});

export const recordSentSchema = z.object({
  messageId: z.uuid(),
  channel: z.enum(keysOf(CHANNEL_LABELS), "Choose how you sent it"),
  sentOn: z.iso.date("Enter a date").refine((value) => value <= todayInIndia(), "The date cannot be in the future"),
});

export const withdrawSentSchema = z.object({
  messageId: z.uuid(),
  note: z.string().trim().min(3, "Say why the entry was wrong").max(500, "Use at most 500 characters"),
});

export const contactPhoneSchema = z.object({
  contactPhone: z
    .string()
    .trim()
    .regex(/^([0-9+][0-9 -]{5,17})?$/, "Enter a phone number, using digits, spaces and hyphens"),
});
