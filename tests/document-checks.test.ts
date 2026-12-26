import { describe, expect, it } from "vitest";
import { loadDataset } from "@/modules/benchmark/dataset";
import { attentionReasons, checkCase, evidenceSupports, formatProblem, pincodeOf, type CaseDocument } from "@/modules/document-intelligence/checks";
import { compareNames } from "@/modules/document-intelligence/names";

describe("compareNames", () => {
  it.each([
    ["Shri Rajeshbhai Kantilal Patel", "PATEL RAJESH KANTILAL", "same"],
    ["Rajesh Kumar Shah", "Rajeshkumar Shah", "same"],
    ["R K Patel", "Rajesh Kantilal Patel", "variant"],
    ["Rajesh Patel", "Rajesh Kantilal Patel", "variant"],
    ["Meena Rajesh Patel", "Rajesh Kantilal Patel", "different"],
    ["Rajesh Kantilal Patel", "Rakesh Kantilal Patel", "different"],
    ["Patel", "Rajesh Kantilal Patel", "different"],
    ["", "Rajesh Patel", "different"],
  ])("%s / %s is %s", (left, right, expected) => {
    expect(compareNames(left, right)).toBe(expected);
    expect(compareNames(right, left)).toBe(expected);
  });
});

describe("field helpers", () => {
  it("finds the PIN code and ignores longer numbers", () => {
    expect(pincodeOf("12 Main Road, Anand 388 001")).toBe("388001");
    expect(pincodeOf("Meter 12345678, no code")).toBeNull();
  });

  it("checks formats, including impossible dates", () => {
    expect(formatProblem("ifsc", "EXMP0000417")).toBeNull();
    expect(formatProblem("ifsc", "EXMP000417")).not.toBeNull();
    expect(formatProblem("bill_date", "2026-02-31")).not.toBeNull();
  });

  it("notices when the quoted text does not contain the value", () => {
    expect(evidenceSupports("bill_date", "2026-12-04", "Bill date 04-12-2026")).toBe(true);
    expect(evidenceSupports("consumer_number", "10482075316", "Consumer No. 10482075361")).toBe(false);
    expect(attentionReasons({ field_key: "ifsc", ai_value: "EXMP0000417", confidence: "high", evidence: "IFSC EXMP0000417" })).toEqual([]);
  });
});

describe("checkCase", () => {
  it("does not compare values from a document of the wrong type", async () => {
    const { cases, referenceDate } = await loadDataset();
    const { record } = cases[0];
    const wrong: CaseDocument = {
      type: "bank_proof",
      detectedType: "identity_proof",
      legibility: "clear",
      values: { holder_name: "Somebody Else" },
    };
    const codes = checkCase(record, [wrong], referenceDate).filter((finding) => finding.documentType === "bank_proof");
    expect(codes.map((finding) => finding.code)).toEqual(["type_mismatch"]);
  });

  // Correct transcriptions must lead to exactly the problems written by hand for each case.
  it("finds the expected problems when every value is read correctly", async () => {
    const { cases, demo, referenceDate } = await loadDataset();
    for (const item of [...cases, ...demo]) {
      const documents = item.documents.map(
        (document): CaseDocument => ({
          type: document.type,
          detectedType: document.fields ? document.type : "identity_proof",
          legibility: "clear",
          values: document.fields ?? {},
        }),
      );
      const found = checkCase(item.record, documents, referenceDate).map((finding) => `${finding.code}:${finding.documentType}`);
      expect(found.sort(), item.code).toEqual([...item.findings].sort());
    }
  });
});
