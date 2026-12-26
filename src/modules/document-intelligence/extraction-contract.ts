import { z } from "zod";

/**
 * The contract between the document model and the rest of the app.
 *
 * model output -> modelExtractionSchema -> toStoredExtraction -> extraction_runs,
 * extracted_fields -> deterministic checks -> findings -> a person's review decision.
 *
 * Bump CONTRACT_VERSION on any change here: it is stored with every run, so evaluation
 * results always say which contract produced them.
 */
export const CONTRACT_VERSION = "1";

export const EXTRACTABLE_TYPES = ["electricity_bill", "identity_proof", "bank_proof"] as const;
export type ExtractableType = (typeof EXTRACTABLE_TYPES)[number];

export const FIELDS_BY_TYPE = {
  electricity_bill: [
    "consumer_name",
    "consumer_number",
    "service_address",
    "utility_name",
    "sanctioned_load_kw",
    "bill_date",
  ],
  identity_proof: ["holder_name", "id_kind", "id_last4", "address"],
  bank_proof: ["account_holder_name", "account_last4", "ifsc", "bank_name"],
} as const satisfies Record<ExtractableType, readonly string[]>;

const FIELD_KEYS = [
  ...FIELDS_BY_TYPE.electricity_bill,
  ...FIELDS_BY_TYPE.identity_proof,
  ...FIELDS_BY_TYPE.bank_proof,
] as const;
export type FieldKey = (typeof FIELD_KEYS)[number];

export const confidenceSchema = z.enum(["high", "medium", "low"]);

export const modelExtractionSchema = z.object({
  detected_type: z.enum([...EXTRACTABLE_TYPES, "other"]),
  type_confidence: confidenceSchema,
  legibility: z.enum(["clear", "partly_legible", "illegible"]),
  fields: z.array(
    z.object({
      key: z.enum(FIELD_KEYS),
      // null means "not visible". The model must not guess.
      value: z.string().nullable(),
      confidence: confidenceSchema,
      // The text on the page that supports the value, so a reviewer can find it.
      evidence: z.string().nullable(),
    }),
  ),
  observations: z.array(
    z.object({
      code: z.enum(["page_missing", "cropped", "blurred", "possible_alteration", "other"]),
      detail: z.string(),
    }),
  ),
});
export type ModelExtraction = z.infer<typeof modelExtractionSchema>;

export type StoredField = {
  field_key: FieldKey;
  ai_value: string | null;
  confidence: z.infer<typeof confidenceSchema>;
  evidence: string | null;
};

const LAST_FOUR_KEYS: ReadonlySet<FieldKey> = new Set(["id_last4", "account_last4"]);
// Aadhaar and account numbers, with or without spaces or hyphens between digits.
const LONG_NUMBER = /\d(?:[ -]?\d){8,17}/g;

function maskLongNumbers(text: string): string {
  return text.replace(LONG_NUMBER, (match) => `••••${match.replace(/\D/g, "").slice(-4)}`);
}

/**
 * Keeps exactly the fields the detected type defines, one row each, and masks identity and
 * bank account numbers even if the model returned them in full.
 */
export function toStoredExtraction(output: ModelExtraction): {
  detectedType: ExtractableType | "other";
  fields: StoredField[];
  safeOutput: ModelExtraction;
} {
  // A consumer number on a bill can be long too, and is not masked.
  const sensitive = output.detected_type !== "electricity_bill";
  const cleaned = output.fields.map((field) => {
    const value = field.value?.trim() || null;
    const digits = value?.replace(/\D/g, "") ?? "";
    let safeValue = value;
    if (LAST_FOUR_KEYS.has(field.key)) safeValue = digits.length >= 4 ? digits.slice(-4) : null;
    else if (value && sensitive) safeValue = maskLongNumbers(value);
    const evidence = field.evidence && sensitive ? maskLongNumbers(field.evidence) : field.evidence;
    return { ...field, value: safeValue, evidence };
  });

  const safeOutput: ModelExtraction = {
    ...output,
    fields: cleaned,
    observations: output.observations.map((observation) => ({
      ...observation,
      detail: maskLongNumbers(observation.detail),
    })),
  };
  if (output.detected_type === "other") return { detectedType: "other", fields: [], safeOutput };

  const fields = FIELDS_BY_TYPE[output.detected_type].map((key): StoredField => {
    const found = cleaned.find((field) => field.key === key);
    return {
      field_key: key,
      ai_value: found?.value ?? null,
      confidence: found?.value ? found.confidence : "low",
      evidence: found?.evidence ?? null,
    };
  });
  return { detectedType: output.detected_type, fields, safeOutput };
}

/** Raised by code, never by the model. Implemented with the extraction module. */
export const RULE_FINDING_CODES = [
  "type_mismatch",
  "missing_field",
  "consumer_number_mismatch",
  "utility_mismatch",
  "name_mismatch",
  "ifsc_format",
  "low_confidence",
] as const;
export type RuleFindingCode = (typeof RULE_FINDING_CODES)[number];

const reason = z.string().trim().min(3, "Give a short reason").max(500);

/** A person's decision on one extracted field. */
export const fieldReviewSchema = z.discriminatedUnion("decision", [
  z.object({ fieldId: z.uuid(), decision: z.literal("accepted") }),
  z.object({
    fieldId: z.uuid(),
    decision: z.literal("corrected"),
    finalValue: z.string().trim().min(1, "Enter the correct value").max(400),
  }),
  z.object({ fieldId: z.uuid(), decision: z.literal("rejected") }),
]);

/** A person's decision on one inconsistency. Dismissing needs a reason. */
export const findingReviewSchema = z.discriminatedUnion("decision", [
  z.object({ findingId: z.uuid(), decision: z.literal("confirmed"), note: reason.optional() }),
  z.object({ findingId: z.uuid(), decision: z.literal("dismissed"), note: reason }),
]);

/**
 * A person's decision on the document. The database refuses "verified" while any field is
 * pending or any blocker finding is open.
 */
export const documentReviewSchema = z.discriminatedUnion("decision", [
  z.object({ documentId: z.uuid(), decision: z.literal("verified") }),
  z.object({ documentId: z.uuid(), decision: z.literal("rejected"), reason }),
]);
