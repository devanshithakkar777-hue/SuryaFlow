import { analyseRound, SCORING_VERSION, visibleTrials } from "@/modules/benchmark/analysis";
import { DATASET_VERSION, loadDataset } from "@/modules/benchmark/dataset";
import { listTrials } from "@/modules/benchmark/queries";
import { scoreCase } from "@/modules/benchmark/scoring";
import { groupRounds, summariseTrials } from "@/modules/benchmark/summary";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { getMember } from "@/modules/identity/session";

/** The timed cases of finished rounds, their scores and the summary as a JSON file, for the submission. */
export async function GET() {
  const member = await getMember();
  if (!member || !OFFICE_ROLES.includes(member.role)) return new Response(null, { status: 403 });
  const [allTrials, dataset] = await Promise.all([listTrials(), loadDataset()]);
  const trials = visibleTrials(allTrials, member.fullName);
  const report = {
    exportedAt: new Date().toISOString(),
    datasetVersion: DATASET_VERSION,
    scoringVersion: SCORING_VERSION,
    summary: summariseTrials(trials, dataset),
    analysis: groupRounds(trials).map((round) => ({
      participant: round[0].participant,
      ...analyseRound(round, dataset),
    })),
    trials: trials.map((trial) => {
      const item = dataset.cases.find((candidate) => candidate.code === trial.caseCode);
      return { ...trial, score: item ? scoreCase(item, trial.final) : null };
    }),
  };
  return new Response(JSON.stringify(report, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="suryaflow-benchmark-${DATASET_VERSION}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
