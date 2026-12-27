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
  escalation: "Tell them who took over",
  information_request: "Ask for information",
  general_follow_up: "General follow-up",
};

export const LANGUAGE_LABELS: Record<MessageLanguage, string> = { en: "English", hi: "Hindi", gu: "Gujarati" };

/**
 * Languages staff can write in. Devanshi checked the Hindi and Gujarati templates on 27 December 2026.
 * Have a person who reads the language check any template that changes, or remove the language here.
 */
export const OFFERED_LANGUAGES: readonly MessageLanguage[] = ["en", "hi", "gu"];

/** Kinds of message whose Hindi and Gujarati wording nobody has checked yet. */
const ENGLISH_ONLY: readonly MessageCategory[] = ["escalation"];

/** Languages staff can write this kind of message in. */
export const languagesFor = (category: MessageCategory): readonly MessageLanguage[] =>
  ENGLISH_ONLY.includes(category) ? ["en"] : OFFERED_LANGUAGES;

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

/** The same channels, for a customer who gets in touch with us. */
export const CONTACT_CHANNEL_LABELS: Record<MessageChannel, string> = {
  phone: "Phone call",
  in_person: "Visit or meeting",
  whatsapp: "WhatsApp",
  sms: "SMS",
  email: "Email",
};

export const CONTACT_TOPIC_LABELS = {
  documents: "Documents",
  progress: "Progress of the application",
  installation: "Installation or visit",
  payment: "Payment",
  problem: "Problem or complaint",
  other: "Something else",
} as const;
export type ContactTopic = keyof typeof CONTACT_TOPIC_LABELS;
