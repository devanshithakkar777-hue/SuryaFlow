import { EXTRACTABLE_TYPES } from "@/modules/document-intelligence/extraction-contract";
import type { BenchmarkCase, Dataset } from "./dataset";
import { ROUND_LENGTH, type Method } from "./schedule";
import { scoreCase, type CaseScore, type Detection, type FieldScore } from "./scoring";
import { finishedRounds, type Trial } from "./summary";

/**
 * The rules in scoring.ts, as described in docs/evaluation-methodology.md. A change to them needs
 * approval, a new version here, and both versions reported side by side.
 */
export const SCORING_VERSION = "1";

export type Share = { correct: number; total: number };
export type ValueErrors = { leftEmpty: number; differentValue: number; notOnDocument: number };
export type Matrix = { truePositives: number; falsePositives: number; trueNegatives: number; falseNegatives: number };
export type TimeSaving = {
  pairs: number;
  savedMs: number;
  /** Part of the time by hand that was saved. Negative when AI help took longer. */
  share: number;
  /** The average again, leaving out one pair at a time. null with fewer than two pairs. */
  range: { lowMs: number; highMs: number } | null;
};
export type ReviewOutcomes = { kept: number; corrected: number; missed: number; madeWrong: number };
export type FailureExample = {
  caseCode: string;
  method: Method;
  /** document.field for a value, or the problem code with its document. */
  subject: string;
  kind: "value" | "missed" | "incorrect";
  expected: string | null;
  actual: string | null;
  /** What the AI had proposed, when it helped. */
  ai: string | null;
};
export type RoundAnalysis = {
  accuracyByDocument: Record<Method, Record<string, Share>>;
  valueErrors: Record<Method, ValueErrors>;
  missingDocuments: Record<Method, Matrix>;
  /** null until a pair has two valid times. */
  effort: TimeSaving | null;
  elapsed: TimeSaving | null;
  /** Pairs left out because a time or a partner is missing. */
  pairsWithoutTime: number;
  review: ReviewOutcomes | null;
  /** More than one entry means the cases were not all measured under the same conditions. */
  versions: { model: string; promptVersion: string }[];
  /** Documents given to the AI, read or not. */
  assistedDocuments: number;
  failures: FailureExample[];
};

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** Correct values by document type, from counts keyed document.field. */
export function accuracyByDocument(byField: Record<string, Share>): Record<string, Share> {
  const result: Record<string, Share> = {};
  for (const [key, { correct, total }] of Object.entries(byField)) {
    const entry = (result[key.split(".")[0]] ??= { correct: 0, total: 0 });
    entry.correct += correct;
    entry.total += total;
  }
  return result;
}

export function valueErrors(fields: readonly FieldScore[]): ValueErrors {
  const wrong = fields.filter((field) => !field.correct);
  return {
    leftEmpty: wrong.filter((field) => field.actual === null).length,
    differentValue: wrong.filter((field) => field.actual !== null && field.expected !== null).length,
    notOnDocument: wrong.filter((field) => field.expected === null).length,
  };
}

/** Every case asks the same question once per document type, so correct silence can be counted too. */
export function missingDocumentMatrix(cases: number, detection: Pick<Detection, "found" | "missed" | "incorrect">): Matrix {
  return {
    truePositives: detection.found,
    falsePositives: detection.incorrect,
    falseNegatives: detection.missed,
    trueNegatives: cases * EXTRACTABLE_TYPES.length - detection.found - detection.incorrect - detection.missed,
  };
}

/** Compares two times of matched pairs. The share is of all time by hand, not an average of percentages. */
export function timeSaving(pairs: readonly { manualMs: number; assistedMs: number }[]): TimeSaving | null {
  const manual = sum(pairs.map((pair) => pair.manualMs));
  if (pairs.length === 0 || manual <= 0) return null;
  const saved = pairs.map((pair) => pair.manualMs - pair.assistedMs);
  const total = sum(saved);
  const without = saved.map((value) => (total - value) / (saved.length - 1));
  return {
    pairs: pairs.length,
    savedMs: total / pairs.length,
    share: total / manual,
    range: pairs.length > 1 ? { lowMs: Math.min(...without), highMs: Math.max(...without) } : null,
  };
}

/**
 * The answers stay hidden from someone partway through a round, even another person's finished round,
 * because they would show the cases still to come.
 */
export function maySeeAnswers(trials: readonly Trial[], participant: string): boolean {
  return trials.filter((trial) => trial.participant === participant).length % ROUND_LENGTH === 0;
}

/** Trials whose answers this person may see: finished rounds, unless they are partway through their own. */
export function visibleTrials(trials: readonly Trial[], participant: string): Trial[] {
  return maySeeAnswers(trials, participant) ? finishedRounds(trials) : [];
}

const isTimed = (trial: Trial | undefined) =>
  trial !== undefined && trial.humanMs > 0 && (trial.method === "manual" || trial.aiMs > 0);

/** The measures added beside the existing summary, for one person's round. */
export function analyseRound(trials: readonly Trial[], dataset: Dataset): RoundAnalysis {
  const scored = trials.flatMap((trial) => {
    const item = dataset.cases.find((candidate) => candidate.code === trial.caseCode);
    return item ? [{ trial, item, score: scoreCase(item, trial.final) }] : [];
  });
  const of = (method: Method) => scored.filter(({ trial }) => trial.method === method);
  const both = <T>(measure: (entries: typeof scored) => T): Record<Method, T> => ({
    manual: measure(of("manual")),
    assisted: measure(of("assisted")),
  });

  const pairNumbers = [...new Set(scored.map(({ item }) => item.pair))];
  const pairs = pairNumbers.flatMap((pair) => {
    const manual = of("manual").find(({ item }) => item.pair === pair)?.trial;
    const assisted = of("assisted").find(({ item }) => item.pair === pair)?.trial;
    return manual && assisted && isTimed(manual) && isTimed(assisted) ? [{ manual, assisted }] : [];
  });
  const versions = new Map(
    of("assisted").map(({ trial }) => {
      const version = { model: trial.model ?? "Not recorded", promptVersion: trial.promptVersion ?? "Not recorded" };
      return [JSON.stringify(version), version];
    }),
  );

  return {
    accuracyByDocument: both((entries) => byDocument(entries.map(({ score }) => score))),
    valueErrors: both((entries) => valueErrors(entries.flatMap(({ score }) => score.fields))),
    missingDocuments: both((entries) => {
      const count = (pick: "found" | "missed" | "incorrect") =>
        sum(entries.map(({ score }) => score[pick].filter((finding) => finding.startsWith("missing_document:")).length));
      return missingDocumentMatrix(entries.length, {
        found: count("found"),
        missed: count("missed"),
        incorrect: count("incorrect"),
      });
    }),
    effort: timeSaving(pairs.map(({ manual, assisted }) => ({ manualMs: manual.humanMs, assistedMs: assisted.humanMs }))),
    elapsed: timeSaving(
      pairs.map(({ manual, assisted }) => ({ manualMs: manual.humanMs, assistedMs: assisted.humanMs + assisted.aiMs })),
    ),
    pairsWithoutTime: pairNumbers.length - pairs.length,
    review: reviewOutcomes(of("assisted")),
    versions: [...versions.values()],
    assistedDocuments: sum(of("assisted").map(({ item }) => item.documents.length)),
    failures: scored.flatMap(({ trial, item, score }) => failuresOf(trial, item, score)),
  };
}

function byDocument(scores: readonly CaseScore[]): Record<string, Share> {
  const byField: Record<string, Share> = {};
  for (const field of scores.flatMap((score) => score.fields)) {
    const entry = (byField[`${field.document}.${field.field}`] ??= { correct: 0, total: 0 });
    entry.total += 1;
    if (field.correct) entry.correct += 1;
  }
  return accuracyByDocument(byField);
}

function reviewOutcomes(entries: readonly { trial: Trial; item: BenchmarkCase; score: CaseScore }[]): ReviewOutcomes | null {
  const outcomes: ReviewOutcomes = { kept: 0, corrected: 0, missed: 0, madeWrong: 0 };
  const withAi = entries.filter(({ trial }) => trial.ai);
  if (withAi.length === 0) return null;
  for (const { trial, item, score } of withAi) {
    const before = scoreCase(item, trial.ai!).fields;
    score.fields.forEach((after, index) => {
      if (before[index].correct) outcomes[after.correct ? "kept" : "madeWrong"] += 1;
      else outcomes[after.correct ? "corrected" : "missed"] += 1;
    });
  }
  return outcomes;
}

function failuresOf(trial: Trial, item: BenchmarkCase, score: CaseScore): FailureExample[] {
  const base = { caseCode: item.code, method: trial.method };
  const problem = (kind: "missed" | "incorrect") => (subject: string) => ({
    ...base, subject, kind, expected: null, actual: null, ai: null,
  });
  return [
    ...score.fields
      .filter((field) => !field.correct)
      .map((field) => ({
        ...base,
        subject: `${field.document}.${field.field}`,
        kind: "value" as const,
        expected: field.expected,
        actual: field.actual,
        ai: trial.ai?.fields[field.document]?.[field.field] ?? null,
      })),
    ...score.missed.map(problem("missed")),
    ...score.incorrect.map(problem("incorrect")),
  ];
}
