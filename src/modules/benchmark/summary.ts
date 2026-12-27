import type { Dataset } from "./dataset";
import type { Method } from "./schedule";
import { ROUND_LENGTH } from "./schedule";
import { countCorrections, scoreCase, totalScores, type Submission, type Totals } from "./scoring";

export type Trial = {
  caseCode: string;
  method: Method;
  participant: string;
  familiarity: string;
  sequenceNo: number;
  humanMs: number;
  aiMs: number;
  costUsd: number | null;
  model: string | null;
  promptVersion: string | null;
  final: Submission;
  /** What the AI proposed before the person changed anything. */
  ai: Submission | null;
  /** Documents the AI could not read, so the person typed them. */
  failedDocuments: number;
};

export type MethodSummary = Totals & {
  averageHumanMs: number;
  averageAiMs: number;
  averageTotalMs: number;
};
export type RoundSummary = {
  participant: string;
  round: number;
  familiarity: string[];
  trials: number;
  manual: MethodSummary | null;
  assisted: MethodSummary | null;
  corrections: { fields: number; fieldsShown: number; findings: number } | null;
  failedDocuments: number;
  assistedCostUsd: number | null;
  pairs: { pair: number; manualMs: number; assistedMs: number; savedMs: number }[];
  averageSavedMs: number | null;
};

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

function summariseMethod(trials: Trial[], dataset: Dataset): MethodSummary | null {
  if (trials.length === 0) return null;
  const scores = trials.flatMap((trial) => {
    const item = dataset.cases.find((candidate) => candidate.code === trial.caseCode);
    return item ? [scoreCase(item, trial.final)] : [];
  });
  return {
    ...totalScores(scores),
    averageHumanMs: average(trials.map((trial) => trial.humanMs)),
    averageAiMs: average(trials.map((trial) => trial.aiMs)),
    averageTotalMs: average(trials.map((trial) => trial.humanMs + trial.aiMs)),
  };
}

const roundKey = (trial: Trial) => JSON.stringify([trial.participant, Math.ceil(trial.sequenceNo / ROUND_LENGTH)]);

/** The trials of each person and round, in the order summariseTrials reports them. */
export function groupRounds(trials: readonly Trial[]): Trial[][] {
  return [...Map.groupBy(trials, roundKey).values()];
}

/** Trials of finished rounds. Scores of an unfinished round would hint at its remaining cases. */
export function finishedRounds(trials: readonly Trial[]): Trial[] {
  const groups = Map.groupBy(trials, roundKey);
  return trials.filter((trial) => groups.get(roundKey(trial))?.length === ROUND_LENGTH);
}

/** One summary per person and round. Rounds are never mixed, because later ones repeat cases. */
export function summariseTrials(trials: readonly Trial[], dataset: Dataset): RoundSummary[] {
  return groupRounds(trials).map((group) => {
    const { participant, sequenceNo } = group[0];
    const round = Math.ceil(sequenceNo / ROUND_LENGTH);
    const manual = group.filter((trial) => trial.method === "manual");
    const assisted = group.filter((trial) => trial.method === "assisted");
    const pairOf = (trial: Trial) => dataset.cases.find((item) => item.code === trial.caseCode)?.pair;
    const pairs = manual.flatMap((trial) => {
      const partner = assisted.find((candidate) => pairOf(candidate) === pairOf(trial));
      const pair = pairOf(trial);
      if (!partner || pair === undefined) return [];
      const assistedMs = partner.humanMs + partner.aiMs;
      return [{ pair, manualMs: trial.humanMs, assistedMs, savedMs: trial.humanMs - assistedMs }];
    });
    const changed = assisted.map((trial) => trial.ai && countCorrections(trial.ai, trial.final));
    const costs = assisted.map((trial) => trial.costUsd);
    return {
      participant,
      round,
      familiarity: [...new Set(group.map((trial) => trial.familiarity))],
      trials: group.length,
      manual: summariseMethod(manual, dataset),
      assisted: summariseMethod(assisted, dataset),
      corrections: assisted.length
        ? {
            fields: changed.reduce((sum, item) => sum + (item?.fields ?? 0), 0),
            fieldsShown: assisted.reduce(
              (sum, trial) => sum + Object.values(trial.ai?.fields ?? {}).reduce((n, fields) => n + Object.keys(fields).length, 0),
              0,
            ),
            findings: changed.reduce((sum, item) => sum + (item?.findings ?? 0), 0),
          }
        : null,
      failedDocuments: assisted.reduce((sum, trial) => sum + trial.failedDocuments, 0),
      assistedCostUsd:
        assisted.length === 0 || costs.some((cost) => cost === null)
          ? null
          : costs.reduce<number>((sum, cost) => sum + (cost ?? 0), 0),
      pairs: pairs.sort((a, b) => a.pair - b.pair),
      averageSavedMs: pairs.length ? average(pairs.map((pair) => pair.savedMs)) : null,
    };
  });
}
