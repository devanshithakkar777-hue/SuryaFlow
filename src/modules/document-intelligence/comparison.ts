import { FIELD_LABELS, pincodeOf, type ApplicationRecord, type CaseDocument, type FindingCode, type RuleFinding } from "./checks";
import type { ExtractableType, FieldKey } from "./extraction-contract";

export type ComparisonState = "match" | "variant" | "mismatch" | "missing" | "not_comparable";
export type ComparisonRow = {
  field: FieldKey;
  label: string;
  /** What the document shows, after any correction. */
  shown: string | null;
  expected: string;
  /** Where the expected value comes from. */
  source: "Application" | "Customer record" | "Identity proof";
  state: ComparisonState;
};

const STATE_BY_CODE: Partial<Record<FindingCode, ComparisonState>> = {
  name_mismatch: "mismatch",
  name_variant: "variant",
  consumer_number_mismatch: "mismatch",
  utility_mismatch: "mismatch",
  pincode_mismatch: "mismatch",
  missing_field: "missing",
};

/**
 * Puts one document's values beside what we hold. The fixed checks decide the state, so this
 * table can never disagree with the problems they report.
 *
 * @param findings the result of checkCase for the same record and documents
 */
export function compareDocument(
  type: ExtractableType,
  record: ApplicationRecord,
  documents: readonly CaseDocument[],
  findings: readonly RuleFinding[],
): ComparisonRow[] {
  const document = documents.find((candidate) => candidate.type === type);
  if (!document || document.detectedType !== type || document.legibility === "illegible") return [];
  const identity = documents.find(
    (candidate) =>
      candidate.type === "identity_proof" &&
      candidate.detectedType === "identity_proof" &&
      candidate.legibility !== "illegible",
  );
  const identityName = identity?.values.holder_name?.trim();
  const customer = { expected: record.customerName, source: "Customer record" } as const;
  const holder = identityName ? ({ expected: identityName, source: "Identity proof" } as const) : customer;

  const row = (field: FieldKey, against: Pick<ComparisonRow, "expected" | "source">): ComparisonRow => {
    const shown = document.values[field]?.trim() || null;
    const states = findings
      .filter((finding) => finding.documentType === type && finding.field === field)
      .flatMap((finding) => STATE_BY_CODE[finding.code] ?? []);
    return { field, label: FIELD_LABELS[field], shown, ...against, state: shown ? (states[0] ?? "match") : "missing" };
  };

  if (type === "identity_proof") return [row("holder_name", customer)];
  if (type === "bank_proof") return [row("account_holder_name", holder)];
  const address = row("service_address", { expected: `PIN ${record.sitePincode}`, source: "Application" });
  return [
    row("consumer_name", holder),
    row("consumer_number", { expected: record.consumerNumber, source: "Application" }),
    row("utility_name", { expected: record.utilityName, source: "Application" }),
    // Only the PIN code of an address is compared, so an address without one proves nothing.
    address.shown && !pincodeOf(address.shown) ? { ...address, state: "not_comparable" } : address,
  ];
}

/** What a reviewer would usually do next. A suggestion only: nothing happens by itself. */
export const SUGGESTED_ACTIONS: Record<FindingCode, string> = {
  missing_document: "Ask the customer for this document.",
  type_mismatch: "Reject it and ask for the right document, or type the values if the type is correct.",
  unreadable_document: "Reject it and ask for a clearer copy.",
  missing_field: "Look for the value on the document. Type it if it is there; otherwise ask for a complete copy.",
  invalid_format: "Compare the value with the document and correct it if it was misread.",
  name_mismatch: "Check for a misreading first. If the names really differ, ask the customer which person is applying.",
  name_variant: "Check that both names belong to the same person.",
  consumer_number_mismatch: "Check for a misreading. Then correct the application, or ask for the bill of this connection.",
  utility_mismatch: "Check the electricity company on the application, or ask for the right bill.",
  pincode_mismatch: "Check the site address on the application against the bill.",
  stale_bill: "Ask for a newer bill if you can. The age limit is our own, not an official rule.",
};

export const suggestedAction = (code: string): string | null => SUGGESTED_ACTIONS[code as FindingCode] ?? null;

/**
 * Turns the reasons for a closer look into plain labels. The model's own confidence has not been
 * calibrated, so it is shown as a reason to look and never as a score.
 */
export function reviewCues(reasons: readonly string[]): { label: "Missing" | "Needs review"; detail: string } | null {
  if (reasons.length === 0) return null;
  if (reasons.includes("Not found")) return { label: "Missing", detail: "The AI did not find this value." };
  const detail = reasons
    .map((reason) => (reason.endsWith("confidence") ? "The AI marked it as uncertain" : reason))
    .join(". ");
  return { label: "Needs review", detail: `${detail}.` };
}
