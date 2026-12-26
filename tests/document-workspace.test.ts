import { describe, expect, it } from "vitest";
import { loadDataset, readCaseFile } from "@/modules/benchmark/dataset";
import { checkCase, FINDING_CODES, type ApplicationRecord, type CaseDocument, type FieldValues } from "@/modules/document-intelligence/checks";
import { compareDocument, reviewCues, suggestedAction } from "@/modules/document-intelligence/comparison";
import type { ExtractableType } from "@/modules/document-intelligence/extraction-contract";
import { isTruncated } from "@/modules/document-intelligence/file-integrity";

const record: ApplicationRecord = {
  customerName: "Asha Ramesh Desai",
  consumerNumber: "00012345678",
  utilityCode: "MGVCL",
  utilityName: "Madhya Gujarat Vij Company Ltd",
  sitePincode: "388001",
};
const document = (type: ExtractableType, values: FieldValues, other: Partial<CaseDocument> = {}): CaseDocument => ({
  type, detectedType: type, legibility: "clear", values, ...other,
});
const bill = (values: FieldValues = {}) =>
  document("electricity_bill", {
    consumer_name: "Asha Ramesh Desai", consumer_number: "12345678", utility_name: "MGVCL",
    service_address: "1 Test Road, Anand 388001", bill_date: "2026-12-01", ...values,
  });
const states = (type: ExtractableType, documents: CaseDocument[]) =>
  Object.fromEntries(
    compareDocument(type, record, documents, checkCase(record, documents, "2026-12-26")).map((row) => [row.field, row.state]),
  );

describe("comparison with the application", () => {
  it("agrees with the fixed checks, including a number that differs only by leading zeros", () => {
    expect(states("electricity_bill", [bill()])).toEqual({
      consumer_name: "match", consumer_number: "match", utility_name: "match", service_address: "match",
    });
  });

  it("marks mismatches, short names and missing values", () => {
    const changed = bill({ consumer_name: "A R Desai", consumer_number: "999", utility_name: null, service_address: "Anand 390001" });
    expect(states("electricity_bill", [changed])).toEqual({
      consumer_name: "variant", consumer_number: "mismatch", utility_name: "missing", service_address: "mismatch",
    });
  });

  it("does not call an address without a PIN code a match", () => {
    expect(states("electricity_bill", [bill({ service_address: "1 Test Road, Anand" })]).service_address).toBe("not_comparable");
  });

  it("compares names with the identity proof once there is one", () => {
    const identity = document("identity_proof", { holder_name: "Asha Ramesh Desai" });
    const bank = document("bank_proof", { account_holder_name: "Ramesh Desai" });
    const compare = (documents: CaseDocument[]) =>
      compareDocument("bank_proof", record, documents, checkCase(record, documents, "2026-12-26"))[0];
    expect(compare([bank])).toMatchObject({ source: "Customer record" });
    expect(compare([bank, identity])).toMatchObject({ source: "Identity proof", expected: "Asha Ramesh Desai" });
  });

  it("compares nothing on a wrong or unreadable document", () => {
    expect(states("electricity_bill", [document("electricity_bill", {}, { detectedType: "other" })])).toEqual({});
    expect(states("electricity_bill", [document("electricity_bill", {}, { legibility: "illegible" })])).toEqual({});
  });

  it("suggests an action for every kind of problem", () => {
    expect(FINDING_CODES.filter((code) => !suggestedAction(code))).toEqual([]);
  });
});

describe("review cues", () => {
  it("never shows the model's own confidence as a score", () => {
    expect(reviewCues([])).toBeNull();
    expect(reviewCues(["Not found"])?.label).toBe("Missing");
    expect(reviewCues(["Medium confidence", "Unusual format"])).toEqual({
      label: "Needs review", detail: "The AI marked it as uncertain. Unusual format.",
    });
  });
});

describe("damaged files", () => {
  it("accepts every synthetic document and refuses the same files cut short", async () => {
    const { cases, demo } = await loadDataset();
    for (const { file } of [...cases, ...demo].flatMap((item) => item.documents)) {
      const { bytes, mimeType } = await readCaseFile(file);
      expect(isTruncated(bytes, mimeType), file).toBe(false);
      expect(isTruncated(bytes.subarray(0, bytes.length / 2), mimeType), `${file}, first half`).toBe(true);
    }
  });

  it("compares the length a WebP or PNG declares", () => {
    const webp = new Uint8Array([..."RIFF"].map((c) => c.charCodeAt(0)).concat([4, 0, 0, 0], [..."WEBP"].map((c) => c.charCodeAt(0))));
    expect(isTruncated(webp, "image/webp")).toBe(false);
    webp[4] = 200;
    expect(isTruncated(webp, "image/webp")).toBe(true);
    expect(isTruncated(new Uint8Array(20), "image/png")).toBe(true);
  });
});
