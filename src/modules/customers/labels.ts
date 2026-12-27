export const CHANGED_FIELD_LABELS = { full_name: "name", phone: "mobile number", email: "email" } as const;

export const CONSENT_PURPOSE_LABELS = {
  details: "Keep their details and documents",
  ai_reading: "Read their documents with AI",
  messages: "Send updates about the application",
} as const;
export type ConsentPurpose = keyof typeof CONSENT_PURPOSE_LABELS;

export const CONSENT_DECISION_LABELS = { agreed: "Agreed", refused: "Refused", withdrawn: "Withdrawn" } as const;

export const CONSENT_METHOD_LABELS = {
  signed_form: "Signed form",
  in_person: "In person",
  phone: "On the phone",
  written_message: "In a written message",
} as const;
