import {
  FIELDS_BY_TYPE,
  type ExtractableType,
  type FieldKey,
  type ModelExtraction,
} from "./extraction-contract";
import { compareNames } from "./names";

/** An internal target, not an official rule. */
export const STALE_BILL_DAYS = 90;

export const FINDING_CODES = [
  "missing_document",
  "type_mismatch",
  "unreadable_document",
  "missing_field",
  "invalid_format",
  "name_mismatch",
  "name_variant",
  "consumer_number_mismatch",
  "utility_mismatch",
  "pincode_mismatch",
  "stale_bill",
] as const;
export type FindingCode = (typeof FINDING_CODES)[number];
export type Severity = "info" | "warning" | "blocker";

export const DOCUMENT_LABELS: Record<ExtractableType | "other", string> = {
  electricity_bill: "Electricity bill",
  identity_proof: "Identity proof",
  bank_proof: "Bank proof",
  other: "Something else",
};

export const FIELD_LABELS: Record<FieldKey, string> = {
  consumer_name: "Consumer name",
  consumer_number: "Consumer number",
  service_address: "Service address",
  utility_name: "Electricity company",
  sanctioned_load_kw: "Sanctioned load (kW)",
  bill_date: "Bill date",
  holder_name: "Name on ID",
  id_kind: "Type of ID",
  id_last4: "ID number, last 4 digits",
  address: "Address",
  account_holder_name: "Account holder",
  account_last4: "Account number, last 4 digits",
  ifsc: "IFSC",
  bank_name: "Bank",
};

/** Useful when present, but a document without it is still complete. */
const OPTIONAL_FIELDS: ReadonlySet<FieldKey> = new Set(["sanctioned_load_kw"]);

export type FieldValues = Partial<Record<FieldKey, string | null>>;

export type CaseDocument = {
  /** The type chosen at upload. */
  type: ExtractableType;
  detectedType: ExtractableType | "other";
  legibility: ModelExtraction["legibility"];
  /** Values after any human correction. */
  values: FieldValues;
};

export type ApplicationRecord = {
  customerName: string;
  consumerNumber: string;
  utilityCode: string;
  utilityName: string;
  sitePincode: string;
};

export type RuleFinding = {
  code: FindingCode;
  severity: Severity;
  documentType: ExtractableType;
  relatedType?: ExtractableType;
  field?: FieldKey;
  message: string;
  /** The values that were compared, for the reviewer and the audit trail. */
  compared: Record<string, string | null>;
};

const letters = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
/** Consumer numbers are compared without spaces, punctuation or leading zeros. */
const connection = (text: string) => letters(text).replace(/^0+(?=.)/, "");

/** The last six-digit PIN code in an address, allowing one space in the middle. */
export function pincodeOf(address: string): string | null {
  const matches = [...address.matchAll(/(?<!\d)([1-9]\d{2}) ?(\d{3})(?!\d)/g)];
  const last = matches.at(-1);
  return last ? last[1] + last[2] : null;
}

export function parseIsoDate(text: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const date = new Date(`${text}T00:00:00Z`);
  // Rejects dates such as 31 February, which Date would roll over.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text) ? date : null;
}

/** Why a value cannot be right, or null when its format is fine. */
export function formatProblem(field: FieldKey, value: string): string | null {
  if (field === "ifsc" && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(value.replace(/\s/g, "").toUpperCase())) {
    return "An IFSC has 11 characters: four letters, a zero, then six letters or digits";
  }
  if (field === "bill_date" && !parseIsoDate(value)) return "This is not a date in the form YYYY-MM-DD";
  if ((field === "id_last4" || field === "account_last4") && !/^\d{4}$/.test(value)) return "Expected four digits";
  if (field === "sanctioned_load_kw" && !(Number.parseFloat(value) > 0)) return "Expected a number above zero";
  return null;
}

function utilityMatches(printed: string, record: ApplicationRecord): boolean {
  const text = letters(printed).replace(/limited/g, "ltd");
  const name = letters(record.utilityName).replace(/limited/g, "ltd");
  return text.includes(letters(record.utilityCode)) || text.includes(name) || (text.length >= 8 && name.includes(text));
}

/**
 * Compares a case's documents with each other and with the application record.
 * Pure and deterministic: the same input always gives the same findings.
 *
 * @param today date in India as YYYY-MM-DD
 */
export function checkCase(record: ApplicationRecord, documents: readonly CaseDocument[], today: string): RuleFinding[] {
  const findings: RuleFinding[] = [];
  const usable = new Map<ExtractableType, FieldValues>();

  for (const type of Object.keys(FIELDS_BY_TYPE) as ExtractableType[]) {
    const document = documents.find((candidate) => candidate.type === type);
    const label = DOCUMENT_LABELS[type];
    if (!document) {
      findings.push({
        code: "missing_document",
        severity: "blocker",
        documentType: type,
        message: `${label} has not been uploaded.`,
        compared: {},
      });
      continue;
    }
    if (document.legibility === "illegible") {
      findings.push({
        code: "unreadable_document",
        severity: "blocker",
        documentType: type,
        message: `${label} cannot be read. Ask for a clearer copy.`,
        compared: {},
      });
      continue;
    }
    if (document.detectedType !== type) {
      findings.push({
        code: "type_mismatch",
        severity: "blocker",
        documentType: type,
        message: `Uploaded as ${label.toLowerCase()}, but it looks like: ${DOCUMENT_LABELS[document.detectedType].toLowerCase()}.`,
        compared: { expected: type, detected: document.detectedType },
      });
      continue;
    }

    usable.set(type, document.values);
    for (const field of FIELDS_BY_TYPE[type]) {
      const value = document.values[field]?.trim();
      if (!value) {
        if (OPTIONAL_FIELDS.has(field)) continue;
        findings.push({
          code: "missing_field",
          severity: "warning",
          documentType: type,
          field,
          message: `${FIELD_LABELS[field]} was not found on the ${label.toLowerCase()}.`,
          compared: {},
        });
        continue;
      }
      const problem = formatProblem(field, value);
      if (problem) {
        findings.push({
          code: "invalid_format",
          severity: "warning",
          documentType: type,
          field,
          message: `${FIELD_LABELS[field]} "${value}" is not valid. ${problem}.`,
          compared: { [field]: value },
        });
      }
    }
  }

  const bill = usable.get("electricity_bill");
  const identity = usable.get("identity_proof");
  const bank = usable.get("bank_proof");

  // Names are compared with the identity proof, or with our own record when there is none.
  const identityName = identity?.holder_name?.trim();
  const reference = identityName || record.customerName;
  const referenceLabel = identityName ? "the identity proof" : "our customer record";
  const names = [
    { type: "identity_proof", field: "holder_name", value: identityName, against: record.customerName, label: "our customer record" },
    { type: "electricity_bill", field: "consumer_name", value: bill?.consumer_name?.trim(), against: reference, label: referenceLabel },
    { type: "bank_proof", field: "account_holder_name", value: bank?.account_holder_name?.trim(), against: reference, label: referenceLabel },
  ] as const;
  for (const { type, field, value, against, label } of names) {
    if (!value) continue;
    const match = compareNames(value, against);
    if (match === "same") continue;
    findings.push({
      code: match === "variant" ? "name_variant" : "name_mismatch",
      severity: match === "variant" ? "info" : "blocker",
      documentType: type,
      relatedType: type !== "identity_proof" && identityName ? "identity_proof" : undefined,
      field,
      message:
        match === "variant"
          ? `The ${DOCUMENT_LABELS[type].toLowerCase()} shows "${value}", a shorter or longer form of "${against}" on ${label}.`
          : `The ${DOCUMENT_LABELS[type].toLowerCase()} shows "${value}", but ${label} has "${against}".`,
      compared: { [field]: value, reference: against },
    });
  }

  if (bill) {
    const number = bill.consumer_number?.trim();
    if (number && connection(number) !== connection(record.consumerNumber)) {
      findings.push({
        code: "consumer_number_mismatch",
        severity: "blocker",
        documentType: "electricity_bill",
        field: "consumer_number",
        message: `The bill shows consumer number ${number}, but the application has ${record.consumerNumber}.`,
        compared: { consumer_number: number, reference: record.consumerNumber },
      });
    }
    const utility = bill.utility_name?.trim();
    if (utility && !utilityMatches(utility, record)) {
      findings.push({
        code: "utility_mismatch",
        severity: "warning",
        documentType: "electricity_bill",
        field: "utility_name",
        message: `The bill is from "${utility}", but the application has ${record.utilityName}.`,
        compared: { utility_name: utility, reference: record.utilityName },
      });
    }
    const pincode = pincodeOf(bill.service_address ?? "");
    if (pincode && pincode !== record.sitePincode) {
      findings.push({
        code: "pincode_mismatch",
        severity: "warning",
        documentType: "electricity_bill",
        field: "service_address",
        message: `The bill address has PIN code ${pincode}, but the site has ${record.sitePincode}.`,
        compared: { pincode, reference: record.sitePincode },
      });
    }
    const billDate = parseIsoDate(bill.bill_date?.trim() ?? "");
    const age = billDate ? (Date.parse(`${today}T00:00:00Z`) - billDate.getTime()) / 86_400_000 : 0;
    if (age > STALE_BILL_DAYS) {
      findings.push({
        code: "stale_bill",
        severity: "info",
        documentType: "electricity_bill",
        field: "bill_date",
        message: `The bill is ${age} days old. Our own target is ${STALE_BILL_DAYS} days or newer.`,
        compared: { bill_date: bill.bill_date ?? null },
      });
    }
  }
  return findings;
}

/** Whether the quoted evidence really contains the value, so an invented value stands out. */
export function evidenceSupports(field: FieldKey, value: string, evidence: string | null): boolean {
  if (!evidence) return false;
  if (field === "bill_date") {
    const date = parseIsoDate(value);
    if (!date) return false;
    const digits: string[] = evidence.match(/\d+/g) ?? [];
    const has = (part: number) => digits.some((digit) => Number(digit) === part);
    const year = date.getUTCFullYear();
    return has(date.getUTCDate()) && (has(year) || has(year % 100));
  }
  // The clerk's name for a kind of ID need not be printed word for word.
  if (field === "id_kind") return true;
  if (field === "sanctioned_load_kw") {
    const numbers: string[] = evidence.match(/\d+(?:\.\d+)?/g) ?? [];
    return numbers.some((number) => Number(number) === Number.parseFloat(value));
  }
  return letters(evidence).includes(letters(value));
}

/** Reasons to look closely at one extracted value. Never used to skip review. */
export function attentionReasons(field: {
  field_key: string;
  ai_value: string | null;
  confidence: "high" | "medium" | "low";
  evidence: string | null;
}): string[] {
  const key = field.field_key as FieldKey;
  if (!field.ai_value) return ["Not found"];
  const reasons: string[] = [];
  if (field.confidence !== "high") reasons.push(`${field.confidence === "low" ? "Low" : "Medium"} confidence`);
  if (formatProblem(key, field.ai_value)) reasons.push("Unusual format");
  if (!evidenceSupports(key, field.ai_value, field.evidence)) reasons.push("Quoted text does not contain this value");
  return reasons;
}
