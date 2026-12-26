import { Download, History, Timer } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { analyseRound, maySeeAnswers, SCORING_VERSION, visibleTrials } from "@/modules/benchmark/analysis";
import { AiAlone } from "@/modules/benchmark/components/ai-alone";
import { Evidence } from "@/modules/benchmark/components/evidence";
import { RoundResult } from "@/modules/benchmark/components/round-result";
import { loadDataset } from "@/modules/benchmark/dataset";
import { listExtractionReports, listTrials } from "@/modules/benchmark/queries";
import { ROUND_LENGTH } from "@/modules/benchmark/schedule";
import { groupRounds, summariseTrials } from "@/modules/benchmark/summary";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "AI Evaluation" };

const METHOD = [
  "Every case is a customer with up to 3 documents. The person or the AI writes down every value and marks every problem.",
  "Answers were written before any AI run. Capitals, spaces, punctuation and date styles are ignored; spelling and digits are not.",
  "The cases form pairs with the same kind of problem. One of each pair is done by hand and the other with AI help, in a balanced order.",
  "AI processing time is reported separately and never compared with a person's time.",
];
const LIMITS = [
  "This is a small matched-pair test. It is directional, not a statistically conclusive production study.",
  "The documents are synthetic, in English, and simpler than many real bills and passbooks.",
  "There are 12 cases, so one mistake moves a percentage noticeably.",
  "Each pair has the same kind of problem, but the two cases are not identical.",
  "A participant who built the product knows what to look for, by hand and with AI.",
  "The same team wrote the cases, their answers and the checks.",
  "Missing documents and other problems are found by fixed rules from what the AI read, not by the AI.",
  "Nothing here shows what a company would save in a month or a year.",
];

export default async function EvaluationPage() {
  const member = await requireMember(OFFICE_ROLES);
  const [{ reports, invalid }, trials, dataset] = await Promise.all([listExtractionReports(), listTrials(), loadDataset()]);
  const visible = visibleTrials(trials, member.fullName);
  const rounds = summariseTrials(visible, dataset);
  const analyses = groupRounds(visible).map((round) => analyseRound(round, dataset));
  const done = trials.filter((trial) => trial.participant === member.fullName).length % ROUND_LENGTH;
  const midRound = !maySeeAnswers(trials, member.fullName);
  const count = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
  const documents = dataset.cases.flatMap((item) => item.documents);
  const scope = [
    ["Cases", `${dataset.cases.length} in ${dataset.cases.length / 2} pairs`],
    ["Documents", documents.length],
    ["Values to read", count(documents.map((document) => Object.keys(document.fields ?? {}).length))],
    ["Problems to find", count(dataset.cases.map((item) => item.findings.length))],
    ["Dataset version", dataset.version],
    ["Scoring version", SCORING_VERSION],
  ];

  return (
    <>
      <PageHeader
        title="AI Evaluation"
        description="How accurate the AI is and how much time it saves, measured on synthetic documents with known answers"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/evaluation/history">
                <History aria-hidden />
                AI activity
              </Link>
            </Button>
            {visible.length > 0 && (
              <Button asChild variant="outline">
                <a href="/api/benchmark/results">
                  <Download aria-hidden />
                  Download results
                </a>
              </Button>
            )}
            <Button asChild>
              <Link href="/evaluation/trial">
                <Timer aria-hidden />
                Start a timed case
              </Link>
            </Button>
          </div>
        }
      />
      <div className="space-y-6">
        <Section id="scope" title="What is measured and how" note={<Evidence kind="synthetic" />}>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-b px-5 py-5 sm:grid-cols-3 lg:grid-cols-6">
            {scope.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-0.5 font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <ul className="grid list-disc gap-x-10 gap-y-2 py-5 pr-5 pl-9 text-muted-foreground marker:text-solar lg:grid-cols-2">
            {METHOD.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Section>

        {rounds.map((summary, index) => (
          <RoundResult key={`${summary.participant}-${summary.round}`} summary={summary} analysis={analyses[index]} />
        ))}
        {rounds.length === 0 && (
          <Section id="comparison" title="By hand compared with AI help" note={<Evidence kind="missing" />}>
            <EmptyState
              icon={Timer}
              title={midRound ? `${done} of ${ROUND_LENGTH} timed cases saved` : "No finished round yet"}
            >
              {midRound
                ? "Results appear when your round is complete, because scores would give away the cases still to come."
                : `A round is ${ROUND_LENGTH} cases, half by hand and half with AI help.`}
            </EmptyState>
          </Section>
        )}

        <AiAlone reports={reports} invalid={invalid} />

        <Section id="limits" title="What these numbers do not show">
          <ul className="grid list-disc gap-x-10 gap-y-2 py-5 pr-5 pl-9 text-muted-foreground marker:text-solar lg:grid-cols-2">
            {LIMITS.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  );
}
