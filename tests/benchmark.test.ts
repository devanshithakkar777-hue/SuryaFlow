import { describe, expect, it } from "vitest";
import { loadDataset } from "@/modules/benchmark/dataset";
import { ROUND_LENGTH, slotFor } from "@/modules/benchmark/schedule";
import { countCorrections, normaliseValue, scoreCase, totalScores, type Submission } from "@/modules/benchmark/scoring";
import { finishedRounds, type Trial } from "@/modules/benchmark/summary";

const perfect = (item: Awaited<ReturnType<typeof loadDataset>>["cases"][number]): Submission => ({
  fields: Object.fromEntries(item.documents.map((document) => [document.type, document.fields ?? {}])),
  findings: item.findings,
});

describe("scoring", () => {
  it("gives full marks to the ground truth", async () => {
    const { cases } = await loadDataset();
    const totals = totalScores(cases.map((item) => scoreCase(item, perfect(item))));
    expect(totals.fieldsCorrect).toBe(totals.fieldsTotal);
    expect(totals.findings).toMatchObject({ missed: 0, incorrect: 0, precision: 1, recall: 1 });
    expect(totals.missingDocuments.found).toBe(4);
  });

  it("counts wrong values, missed problems and incorrect ones", async () => {
    const item = (await loadDataset()).cases.find(({ code }) => code === "A2")!;
    const submission: Submission = {
      fields: { electricity_bill: { consumer_number: "21750948363" } },
      findings: ["missing_document:bank_proof", "stale_bill:electricity_bill"],
    };
    const score = scoreCase(item, submission);
    expect(score.found).toEqual(["missing_document:bank_proof"]);
    expect(score.missed).toEqual(["missing_field:electricity_bill"]);
    expect(score.incorrect).toEqual(["stale_bill:electricity_bill"]);
    // The bill has no date, so leaving it empty is the only correct answer on this submission.
    expect(score.fields.filter((field) => field.correct).map((field) => field.field)).toEqual(["bill_date"]);
  });

  it("ignores formatting but not content", () => {
    expect(normaliseValue("bill_date", "4/12/2026")).toBe("2026-12-04");
    expect(normaliseValue("sanctioned_load_kw", "3.00 kW")).toBe("3");
    expect(normaliseValue("address", "14, Main Rd.")).toBe(normaliseValue("address", "14 main rd"));
    expect(normaliseValue("ifsc", "EXMP0000417")).not.toBe(normaliseValue("ifsc", "EXMP0000471"));
  });

  it("counts what a reviewer changed", () => {
    const ai: Submission = { fields: { bank_proof: { ifsc: "A", bank_name: "B" } }, findings: ["x:y"] };
    const final: Submission = { fields: { bank_proof: { ifsc: "a", bank_name: "C" } }, findings: ["z:y"] };
    expect(countCorrections(ai, final)).toEqual({ fields: 1, findings: 2 });
  });
});

describe("finished rounds", () => {
  it("withholds the scores of a round until its last case", () => {
    const trial = (sequenceNo: number, participant = "Asha"): Trial => ({
      ...slotFor(sequenceNo),
      participant,
      familiarity: "",
      humanMs: 1,
      aiMs: 0,
      costUsd: null,
      model: null,
      promptVersion: null,
      final: { fields: {}, findings: [] },
      ai: null,
      failedDocuments: 0,
    });
    const round = Array.from({ length: ROUND_LENGTH }, (_, index) => trial(index + 1));
    expect(finishedRounds(round.slice(0, -1))).toEqual([]);
    expect(finishedRounds([...round, trial(ROUND_LENGTH + 1), trial(1, "Ravi")])).toEqual(round);
  });
});

describe("schedule", () => {
  const round = Array.from({ length: ROUND_LENGTH }, (_, index) => slotFor(index + 1));

  it("shows every case once and each pair once per method", async () => {
    const { cases } = await loadDataset();
    expect(round.map((slot) => slot.caseCode).sort()).toEqual(cases.map((item) => item.code).sort());
    for (const pair of [1, 2, 3, 4, 5, 6]) {
      expect(round.filter((slot) => slot.caseCode.endsWith(String(pair))).map((slot) => slot.method).sort()).toEqual(["assisted", "manual"]);
    }
  });

  it("gives both methods the same average position and swaps them next round", () => {
    const positions = (method: string) => round.filter((slot) => slot.method === method).reduce((sum, slot) => sum + slot.sequenceNo, 0);
    expect(positions("manual")).toBe(positions("assisted"));
    expect(slotFor(ROUND_LENGTH + 1)).toMatchObject({ round: 2, caseCode: "A1", method: "assisted" });
  });
});
