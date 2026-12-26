import { describe, expect, it } from "vitest";
import { loadDataset, readCaseFile } from "@/modules/benchmark/dataset";
import { checkCase, FINDING_CODES, type ApplicationRecord, type CaseDocument, type FieldValues } from "@/modules/document-intelligence/checks";
import { compareDocument, reviewCues, suggestedAction } from "@/modules/document-intelligence/comparison";
import type { ExtractableType } from "@/modules/document-intelligence/extraction-contract";
import { isTruncated } from "@/modules/document-intelligence/file-integrity";
import { documentHistory, isReading } from "@/modules/document-intelligence/history";
import { safeCause } from "@/modules/document-intelligence/safe-log";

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

describe("review history", () => {
  const at = (minute: number) => `2026-12-26T10:${String(minute).padStart(2, "0")}:00Z`;
  const field = (key: string, review: string, ai: string | null, final: string | null) => ({
    field_key: key, ai_value: ai, final_value: final, review, reviewed_by: "asha", reviewed_at: at(3),
  });

  it("tells who did what, with reasons and corrections, newest first", () => {
    const events = documentHistory({
      uploaded_at: at(0), uploaded_by: "ravi",
      runs: [
        { status: "failed", provider: "google", model: "m", started_at: at(1), error_code: "timeout", requested_by: "asha", extracted_fields: [] },
        {
          status: "succeeded", provider: "google", model: "m", started_at: at(2), error_code: null, requested_by: "asha",
          extracted_fields: [
            field("ifsc", "corrected", "EXMP1", "EXMP2"),
            field("bank_name", "accepted", "Bank", "Bank"),
            field("account_last4", "accepted", "1234", "1234"),
            { ...field("account_holder_name", "pending", "A", null), reviewed_by: null, reviewed_at: null },
          ],
        },
      ],
      changes: [
        { at: at(5), actor_id: "asha", before: { status: "pending_review" }, after: { status: "verified" } },
        { at: at(6), actor_id: "ravi", before: { status: "verified" }, after: { status: "pending_review", reopen_reason: "Wrong person" } },
        { at: at(7), actor_id: "asha", before: { status: "pending_review" }, after: { status: "rejected", rejection_reason: "Blurred" } },
        { at: at(8), actor_id: "asha", before: { task_id: null }, after: { task_id: "x" } },
      ],
      findings: [{ status: "dismissed", message: "Names differ.", resolution_note: "Married name", resolved_by: "asha", resolved_at: at(4) }],
    });
    expect(events.map((event) => event.text)).toEqual([
      "Rejected", "Review reopened", "Verified", "Problem dismissed", "IFSC corrected", "2 values accepted as read",
      "Read by AI (m)", "AI reading failed (m)", "Uploaded",
    ]);
    expect(events[0]).toMatchObject({ actorId: "asha", detail: "Blurred" });
    expect(events[1]).toMatchObject({ actorId: "ravi", detail: "Wrong person" });
    expect(events[4].detail).toBe("“EXMP1” to “EXMP2”");
  });

  it("repeats a reason that was given twice in a row", () => {
    const reopened = (minute: number, extra: object) => ({
      at: at(minute), actor_id: "asha", before: { status: "verified" }, after: { status: "pending_review", ...extra },
    });
    const events = documentHistory({
      uploaded_at: at(0), uploaded_by: "asha", runs: [], findings: [], changes: [reopened(3, {}), reopened(1, { reopen_reason: "Wrong person" })],
    });
    expect(events.map((event) => event.detail)).toEqual(["Wrong person", "Wrong person", undefined]);
  });

  it("treats a reading that never ended as over", () => {
    const now = Date.parse(at(10));
    expect(isReading({ status: "running", started_at: at(9) }, now)).toBe(true);
    expect(isReading({ status: "running", started_at: at(7) }, now)).toBe(false);
    expect(isReading(undefined, now)).toBe(false);
  });
});

describe("logs", () => {
  it("keep document contents and provider messages out", () => {
    const cause = Object.assign(new TypeError("Asha Desai, account 1234"), { status: 429 });
    expect(safeCause(cause)).toBe("TypeError 429");
    expect(safeCause(Object.assign(new Error("x"), { code: "Asha Desai 1234" }))).toBe("Error");
    expect(safeCause("Asha Desai")).toBe("unknown");
  });
});
