import type { Database } from "@/lib/supabase/database.types";

type Enums = Database["public"]["Enums"];
export type MessageCategory = Enums["message_category"];
export type MessageLanguage = Enums["message_language"];
export type MessageChannel = Enums["message_channel"];
/** Where a saved message stands. There is no "delivered": SuryaFlow has no evidence of it. */
export type MessageStatus = "reviewed" | "copied" | "recorded_sent";

export const CATEGORY_LABELS: Record<MessageCategory, string> = {
  document_request: "Ask for missing documents",
  document_replacement: "Ask for a new copy",
  installation_schedule: "Propose an installation visit",
  installation_follow_up: "Follow up after installation",
  progress_update: "Application progress",
  delay_acknowledgement: "Apologise for a slow update",
  information_request: "Ask for information",
  general_follow_up: "General follow-up",
};

export const LANGUAGE_LABELS: Record<MessageLanguage, string> = { en: "English", hi: "Hindi", gu: "Gujarati" };

/**
 * Languages staff can write in. Devanshi checked the Hindi and Gujarati templates on 27 December 2026.
 * Have a person who reads the language check any template that changes, or remove the language here.
 */
export const OFFERED_LANGUAGES: readonly MessageLanguage[] = ["en", "hi", "gu"];

export const CHANNEL_LABELS: Record<MessageChannel, string> = {
  whatsapp: "WhatsApp",
  sms: "SMS",
  email: "Email",
  phone: "Read out on a call",
  in_person: "In person",
};

export const MESSAGE_STATUS_LABELS: Record<MessageStatus, string> = {
  reviewed: "Reviewed, not copied",
  copied: "Copied, not recorded as sent",
  recorded_sent: "Recorded as sent by staff",
};
