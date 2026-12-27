import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { accuracyByDocument, analyseRound, maySeeAnswers, missingDocumentMatrix, SCORING_VERSION, timeSaving, visibleTrials } from "@/modules/benchmark/analysis";
import { loadDataset, type Dataset } from "@/modules/benchmark/dataset";
import { describeSaving } from "@/modules/benchmark/format";
import { parseReports } from "@/modules/benchmark/reports";
import { ROUND_LENGTH, slotFor } from "@/modules/benchmark/schedule";
import type { Submission } from "@/modules/benchmark/scoring";
import { summariseTrials, type Trial } from "@/modules/benchmark/summary";

/** Invented numbers: they test the arithmetic and are never shown as results. */
function round(dataset: Dataset, change: (trial: Trial) => Partial<Trial> = () => ({}), participant = "Asha"): Trial[] {
  return Array.from({ length: ROUND_LENGTH }, (_, index) => {
    const slot = slotFor(index + 1);
    const item = dataset.cases.find((candidate) => candidate.code === slot.caseCode)!;
    const answer = (): Submission => ({
      fields: Object.fromEntries(item.documents.map((document) => [document.type, { ...document.fields }])),
      findings: [...item.findings],
    });
    const assisted = slot.method === "assisted";
    const trial: Trial = {
      ...slot, participant, familiarity: "", humanMs: assisted ? 60_000 : 100_000, aiMs: assisted ? 10_000 : 0,
      costUsd: null, model: assisted ? "test-model" : null, promptVersion: assisted ? "1" : null,
      final: answer(), ai: assisted ? answer() : null, failedDocuments: 0,
    };
    return { ...trial, ...change(trial) };
  });
}

describe("time saved", () => {
  it("keeps human effort and elapsed time apart", async () => {
    const { effort, elapsed, pairsWithoutTime } = analyseRound(round(await loadDataset()), await loadDataset());
    expect(effort).toEqual({ pairs: 6, savedMs: 40_000, share: 0.4, range: { lowMs: 40_000, highMs: 40_000 } });
    expect(elapsed).toMatchObject({ savedMs: 30_000, share: 0.3 });
    expect(pairsWithoutTime).toBe(0);
  });

  it("weighs the share by time and shows how much one pair matters", () => {
    const saving = timeSaving([{ manualMs: 100, assistedMs: 50 }, { manualMs: 300, assistedMs: 270 }])!;
    expect(saving).toEqual({ pairs: 2, savedMs: 40, share: 0.2, range: { lowMs: 30, highMs: 50 } });
    expect(timeSaving([{ manualMs: 100, assistedMs: 50 }])?.range).toBeNull();
  });

  it("reports extra time as extra time", () => {
    expect(describeSaving(timeSaving([{ manualMs: 10_000, assistedMs: 12_000 }])!)).toBe(
      "None: AI help took 2.0 s per case (20.0%) longer",
    );
  });

  it("calculates nothing without comparable times", async () => {
    const dataset = await loadDataset();
    expect(timeSaving([])).toBeNull();
    expect(timeSaving([{ manualMs: 0, assistedMs: 5 }])).toBeNull();
    const manualOnly = round(dataset).filter((trial) => trial.method === "manual");
    expect(analyseRound(manualOnly, dataset)).toMatchObject({ effort: null, elapsed: null, pairsWithoutTime: 6, review: null });
    const oneMissing = round(dataset, (trial) => (trial.sequenceNo === 1 ? { humanMs: 0 } : {}));
    expect(analyseRound(oneMissing, dataset)).toMatchObject({ effort: { pairs: 5 }, pairsWithoutTime: 1 });
  });
});

describe("quality breakdown", () => {
  it("counts true negatives only where every answer is known", async () => {
    const dataset = await loadDataset();
    expect(missingDocumentMatrix(12, { found: 3, missed: 1, incorrect: 2 })).toEqual({
      truePositives: 3, falseNegatives: 1, falsePositives: 2, trueNegatives: 30,
    });
    const { manual, assisted } = analyseRound(round(dataset), dataset).missingDocuments;
    expect(manual.truePositives + assisted.truePositives).toBe(4);
    expect(manual.trueNegatives + assisted.trueNegatives).toBe(32);
  });

  it("adds up accuracy by document type", () => {
    expect(accuracyByDocument({ "a.x": { correct: 1, total: 2 }, "a.y": { correct: 2, total: 2 }, "b.x": { correct: 0, total: 1 } })).toEqual({
      a: { correct: 3, total: 4 }, b: { correct: 0, total: 1 },
    });
  });

  it("separates what review caught, missed and broke, and lists every mistake", async () => {
    const dataset = await loadDataset();
    const bill = (submission: Submission, values: Record<string, string | null>): Submission => ({
      ...submission,
      fields: { ...submission.fields, electricity_bill: { ...submission.fields.electricity_bill, ...values } },
    });
    const target = round(dataset).find((trial) => trial.method === "assisted" && trial.final.fields.electricity_bill?.utility_name)!;
    const trials = round(dataset, (trial) =>
      trial.sequenceNo === target.sequenceNo
        ? {
            ai: bill(trial.ai!, { consumer_name: "Wrong", consumer_number: "1" }),
            final: bill(trial.final, { consumer_number: "1", utility_name: null }),
          }
        : {},
    );
    const analysis = analyseRound(trials, dataset);
    expect(analysis.review).toMatchObject({ corrected: 1, missed: 1, madeWrong: 1 });
    expect(analysis.valueErrors).toMatchObject({ manual: { leftEmpty: 0, differentValue: 0 }, assisted: { leftEmpty: 1, differentValue: 1 } });
    expect(analysis.failures.map((failure) => failure.subject).sort()).toEqual(["electricity_bill.consumer_number", "electricity_bill.utility_name"]);
    expect(analysis.failures.find((failure) => failure.subject.endsWith("number"))).toMatchObject({ actual: "1", ai: "1" });
  });

  it("notices a model or prompt that changed during the round", async () => {
    const dataset = await loadDataset();
    expect(analyseRound(round(dataset), dataset).versions).toHaveLength(1);
    const changed = round(dataset, (trial) => (trial.sequenceNo === 2 ? { promptVersion: "2" } : {}));
    expect(analyseRound(changed, dataset).versions).toHaveLength(2);
  });
});

describe("answer protection", () => {
  it("hides every answer from someone partway through a round", async () => {
    const dataset = await loadDataset();
    const finished = round(dataset);
    const started = round(dataset, undefined, "Ravi").slice(0, 3);
    expect(visibleTrials(started, "Ravi")).toEqual([]);
    expect(visibleTrials([...finished, ...started], "Ravi")).toEqual([]);
    expect(maySeeAnswers([...finished, ...started], "Asha")).toBe(true);
    expect(visibleTrials([...finished, ...started], "Asha")).toEqual(finished);
    expect(summariseTrials(finished, dataset)).toHaveLength(1);
  });

  // The saved timed cases refer to these exact files. A correction belongs in a new dataset version.
  it("keeps dataset v1 unchanged", () => {
    const hash = createHash("sha256");
    const files = readdirSync("benchmark/v1", { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => `${entry.parentPath}/${entry.name}`.replaceAll("\\", "/"))
      .sort();
    for (const file of files) {
      const bytes = readFileSync(file);
      hash.update(file).update(file.endsWith(".json") ? bytes.toString("utf8").replaceAll("\r\n", "\n") : bytes);
    }
    expect(hash.digest("hex")).toBe("b137412589e4ce49809194cbebeedfad6666b1123ed5e112f2f0978271dc771f");
  });
});

describe("saved AI runs", () => {
  const detection = { found: 1, missed: 0, incorrect: 0, precision: 1, recall: 1 };
  const report = {
    measuredAt: "2026-01-02T00:00:00.000Z", datasetVersion: "v1", provider: "test", model: "test-model", promptVersion: "1",
    documents: 2, failedDocuments: 1, failures: { timeout: 1 },
    totals: { cases: 1, fieldsCorrect: 1, fieldsTotal: 2, findings: detection, missingDocuments: detection },
    fieldAccuracy: { "bank_proof.ifsc": { correct: 1, total: 2 } },
    averageCaseMs: 1000, inputTokens: 10, outputTokens: 5, costUsd: null,
  };
  const parse = (...items: unknown[]) => parseReports(items.map((item) => (typeof item === "string" ? item : JSON.stringify(item))));

  it("puts the first run first and reads runs saved before scoring had a version", () => {
    const { reports } = parse({ ...report, scoringVersion: "2" }, { ...report, measuredAt: "2026-01-01T00:00:00.000Z" });
    expect(reports.map((item) => item.scoringVersion)).toEqual(["1", "2"]);
    expect(SCORING_VERSION).toBe("1");
  });

  it("refuses damaged and impossible results", () => {
    const impossible = { ...report, totals: { ...report.totals, fieldsCorrect: 3 } };
    expect(parse(report, "{", impossible, { ...report, failedDocuments: 9 }, { ...report, averageCaseMs: -1 })).toMatchObject({
      reports: [{ costUsd: null }], invalid: 4,
    });
  });
});
