import { describe, expect, it } from "vitest";
import {
  documentReviewSchema,
  findingReviewSchema,
  modelExtractionSchema,
  toStoredExtraction,
  type ModelExtraction,
} from "@/modules/document-intelligence/extraction-contract";

const output = (overrides: Partial<ModelExtraction>): ModelExtraction => ({
  detected_type: "identity_proof",
  type_confidence: "high",
  legibility: "clear",
  fields: [],
  observations: [],
  ...overrides,
});

describe("toStoredExtraction", () => {
  it("keeps only the last four digits of identity numbers, wherever they appear", () => {
    const result = toStoredExtraction(
      output({
        fields: [
          { key: "id_last4", value: "1234 5678 9012", confidence: "high", evidence: "No. 1234 5678 9012", page: 1 },
          { key: "address", value: "ID 1234-5678-9012, Anand 388001", confidence: "high", evidence: null, page: 1 },
        ],
        observations: [{ code: "other", detail: "Number 123456789012 is visible" }],
      }),
    );
    expect(result.fields.find((field) => field.field_key === "id_last4")?.ai_value).toBe("9012");
    expect(JSON.stringify(result)).not.toMatch(/1234[ -]?5678/);
    expect(result.fields.find((field) => field.field_key === "address")?.ai_value).toContain("388001");
  });

  it("does not mask a long consumer number on a bill", () => {
    const result = toStoredExtraction(
      output({
        detected_type: "electricity_bill",
        fields: [{ key: "consumer_number", value: "10203040506", confidence: "high", evidence: null, page: 1 }],
      }),
    );
    expect(result.fields.find((field) => field.field_key === "consumer_number")?.ai_value).toBe("10203040506");
  });

  it("returns one row per expected field, marks absent ones low confidence and drops foreign ones", () => {
    const result = toStoredExtraction(
      output({
        detected_type: "bank_proof",
        fields: [
          { key: "ifsc", value: "SBIN0001234", confidence: "high", evidence: null, page: 1 },
          { key: "bill_date", value: "2026-11-01", confidence: "high", evidence: null, page: 1 },
        ],
      }),
    );
    expect(result.fields.map((field) => field.field_key)).toEqual([
      "account_holder_name",
      "account_last4",
      "ifsc",
      "bank_name",
    ]);
    expect(result.fields[0]).toMatchObject({ ai_value: null, confidence: "low" });
  });
});

describe("contracts", () => {
  it("rejects model output outside the contract", () => {
    expect(modelExtractionSchema.safeParse({ ...output({}), detected_type: "passport" }).success).toBe(false);
  });

  it("needs a reason to reject a document or dismiss a finding", () => {
    const id = "7f3f0d4e-7a52-4f0e-9c1b-0d5a5b0f1a11";
    expect(documentReviewSchema.safeParse({ documentId: id, decision: "rejected" }).success).toBe(false);
    expect(documentReviewSchema.safeParse({ documentId: id, decision: "verified" }).success).toBe(true);
    expect(findingReviewSchema.safeParse({ findingId: id, decision: "dismissed" }).success).toBe(false);
  });
});
