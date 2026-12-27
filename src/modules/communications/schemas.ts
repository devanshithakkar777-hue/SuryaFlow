import { z } from "zod";
import { todayInIndia } from "@/lib/format";
import { keysOf } from "@/modules/applications/labels";
import {
  CATEGORY_LABELS,
  CHANNEL_LABELS,
  CONTACT_CHANNEL_LABELS,
  CONTACT_TOPIC_LABELS,
  LANGUAGE_LABELS,
  OFFERED_LANGUAGES,
} from "./labels";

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
  /** Set when the person started from the AI wording: the recorded call, and the text it gave. */
  aiRunId: z.union([z.uuid(), z.literal("")]).default(""),
  aiText: messageText.default(""),
});

export const suggestWordingSchema = z.object({
  applicationId: z.uuid(),
  category: z.enum(keysOf(CATEGORY_LABELS)),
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

/** What staff note when a customer gets in touch. */
export const contactSchema = z.object({
  customerId: z.uuid(),
  applicationId: z.union([z.uuid(), z.literal("")]),
  channel: z.enum(keysOf(CONTACT_CHANNEL_LABELS), "Choose how they got in touch"),
  topic: z.enum(keysOf(CONTACT_TOPIC_LABELS), "Choose what it was about"),
  contactName: z.union([
    z.literal(""),
    z.string().trim().min(2, "Use at least 2 characters").max(80, "Use at most 80 characters"),
  ]),
  summary: z.string().trim().min(5, "Say what they asked or told you").max(1000, "Use at most 1,000 characters"),
  contactedOn: z.iso.date("Enter a date").refine((value) => value <= todayInIndia(), "The date cannot be in the future"),
  contactedAt: z.union([z.literal(""), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a time")]),
});

export const withdrawContactSchema = z.object({
  contactId: z.uuid(),
  reason: z.string().trim().min(3, "Say why the entry was wrong").max(500, "Use at most 500 characters"),
});

export const followUpSchema = z.object({
  source: z.enum(["message", "contact"]),
  sourceId: z.uuid(),
  title: z.string().trim().min(3, "Say what to do").max(160, "Use at most 160 characters"),
  dueOn: z.iso.date("Choose a day").refine((value) => value >= todayInIndia(), "The day cannot be in the past"),
  assigneeId: z.uuid("Choose who does it"),
});
