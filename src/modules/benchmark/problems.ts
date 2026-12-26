import { DOCUMENT_LABELS, STALE_BILL_DAYS, type FindingCode } from "@/modules/document-intelligence/checks";
import { EXTRACTABLE_TYPES, type ExtractableType } from "@/modules/document-intelligence/extraction-contract";

const LABELS: Record<FindingCode, string> = {
  missing_document: "Not uploaded",
  type_mismatch: "Wrong kind of document",
  unreadable_document: "Cannot be read",
  missing_field: "A value is missing from the document",
  name_mismatch: "Name belongs to someone else or is spelled differently",
  name_variant: "Name is a short form, such as initials",
  consumer_number_mismatch: "Consumer number differs from the application",
  utility_mismatch: "Electricity company differs from the application",
  pincode_mismatch: "PIN code differs from the application",
  invalid_format: "A value has an invalid format",
  stale_bill: `Bill is more than ${STALE_BILL_DAYS} days old`,
};
const ANY_DOCUMENT: FindingCode[] = [
  "missing_document",
  "type_mismatch",
  "unreadable_document",
  "missing_field",
  "invalid_format",
  "name_mismatch",
  "name_variant",
];
const BILL_ONLY: FindingCode[] = ["consumer_number_mismatch", "utility_mismatch", "pincode_mismatch", "stale_bill"];

/** The same checklist is used by hand and with AI, so both methods answer the same questions. */
export const PROBLEM_CHECKLIST: { type: ExtractableType; label: string; problems: { id: string; label: string }[] }[] =
  EXTRACTABLE_TYPES.map((type) => ({
    type,
    label: DOCUMENT_LABELS[type],
    problems: [...ANY_DOCUMENT, ...(type === "electricity_bill" ? BILL_ONLY : [])].map((code) => ({
      id: `${code}:${type}`,
      label: LABELS[code],
    })),
  }));

export function describeProblem(id: string): string {
  const [code, type] = id.split(":") as [FindingCode, ExtractableType];
  return `${DOCUMENT_LABELS[type] ?? type}: ${(LABELS[code] ?? code).toLowerCase()}`;
}
