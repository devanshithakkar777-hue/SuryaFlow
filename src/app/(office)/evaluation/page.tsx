import { Bot, Download, FileText, ScanSearch, Timer } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { StatCard } from "@/components/stat-card";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { loadDataset } from "@/modules/benchmark/dataset";
import { latestExtractionReport, listTrials } from "@/modules/benchmark/queries";
import { TimeComparison } from "@/modules/benchmark/components/time-comparison";
import { ROUND_LENGTH } from "@/modules/benchmark/schedule";
import type { Detection } from "@/modules/benchmark/scoring";
import { finishedRounds, summariseTrials, type MethodSummary, type RoundSummary } from "@/modules/benchmark/summary";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "AI Evaluation" };

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const share = (part: number, whole: number) =>
  whole === 0 ? "Nothing to count" : `${part} of ${whole} (${((100 * part) / whole).toFixed(1)}%)`;
const percent = (part: number, whole: number) => (whole === 0 ? "None" : `${((100 * part) / whole).toFixed(1)}%`);
const foundOf = (detection: Detection) => share(detection.found, detection.found + detection.missed);
const correctOf = (detection: Detection) => share(detection.found, detection.found + detection.incorrect);
const cost = (usd: number | null) => (usd === null ? "Not known" : `USD ${usd.toFixed(4)}`);

function RoundResult({ summary }: { summary: RoundSummary }) {
  const { manual, assisted, corrections } = summary;
  const row = (label: string, value: (method: MethodSummary) => string) => (
    <TableRow key={label}>
      <TableCell className="whitespace-normal">{label}</TableCell>
      {[manual, assisted].map((method, index) => (
        <TableCell key={index} className="tabular-nums">
          {method ? value(method) : "Not measured"}
        </TableCell>
      ))}
    </TableRow>
  );
  return (
    <Section
      id={`round-${summary.participant}-${summary.round}`.replace(/\s/g, "-")}
      title={`By hand compared with AI help: ${summary.participant}, round ${summary.round}`}
      note={`${summary.trials} of ${ROUND_LENGTH} cases done`}
    >
      {manual && assisted && <TimeComparison manual={manual} assisted={assisted} summary={summary} />}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Measure</TableHead>
            <TableHead>By hand</TableHead>
            <TableHead>With AI help</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {row("Cases", (method) => String(method.cases))}
          {row("AI time per case", (method) => (method === manual ? "None" : seconds(method.averageAiMs)))}
          {row("Person's time per case", (method) => seconds(method.averageHumanMs))}
          {row("Total time per case", (method) => seconds(method.averageTotalMs))}
          {row("Values correct at the end", (method) => share(method.fieldsCorrect, method.fieldsTotal))}
          {row("Problems found, out of all real problems (recall)", (method) => foundOf(method.findings))}
          {row("Missing documents found (recall)", (method) => foundOf(method.missingDocuments))}
          {row("Documents marked missing that were missing (precision)", (method) =>
            correctOf(method.missingDocuments),
          )}
          {row("Marked problems that were real (precision)", (method) => correctOf(method.findings))}
          {row("Marked by mistake (false positives)", (method) => String(method.findings.incorrect))}
          {row("Missed (false negatives)", (method) => String(method.findings.missed))}
        </TableBody>
      </Table>
      <div className="space-y-1.5 border-t bg-muted/50 px-5 py-4">
        <p className="font-medium">
          {summary.averageSavedMs === null
            ? "Time saved is shown once both cases of a pair are done."
            : summary.averageSavedMs >= 0
              ? `AI help saved ${seconds(summary.averageSavedMs)} per case on average, over ${summary.pairs.length} matched pairs.`
              : `AI help took ${seconds(-summary.averageSavedMs)} longer per case on average, over ${summary.pairs.length} matched pairs.`}
        </p>
        {corrections && (
          <p>
            The person changed {share(corrections.fields, corrections.fieldsShown)} AI values and {corrections.findings}{" "}
            problem marks. The AI could not read {summary.failedDocuments}{" "}
            {summary.failedDocuments === 1 ? "document" : "documents"}. Paid-tier cost of these AI runs:{" "}
            {cost(summary.assistedCostUsd)}.
          </p>
        )}
        <p className="text-muted-foreground">
          Familiarity: {summary.familiarity.join("; ")}.
          {summary.round > 1 && " These cases had been seen in an earlier round."}
        </p>
      </div>
    </Section>
  );
}

export default async function EvaluationPage() {
  await requireMember(OFFICE_ROLES);
  const [report, trials, dataset] = await Promise.all([latestExtractionReport(), listTrials(), loadDataset()]);
  const finished = finishedRounds(trials);
  const rounds = summariseTrials(finished, dataset);
  const inProgress = trials.length - finished.length;
  return (
    <>
      <PageHeader
        title="AI Evaluation"
        description="Measured on synthetic documents with known answers"
        actions={
          <div className="flex gap-2">
            {finished.length > 0 && (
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
        {report && (
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              icon={FileText}
              label="Values read correctly"
              value={percent(report.totals.fieldsCorrect, report.totals.fieldsTotal)}
              note={`${report.totals.fieldsCorrect} of ${report.totals.fieldsTotal}, AI alone`}
            />
            <StatCard
              icon={ScanSearch}
              label="Real problems found"
              value={percent(
                report.totals.findings.found,
                report.totals.findings.found + report.totals.findings.missed,
              )}
              note={`${report.totals.findings.found} of ${report.totals.findings.found + report.totals.findings.missed}, AI alone`}
            />
            <StatCard
              icon={Bot}
              label="AI time per case"
              value={seconds(report.averageCaseMs)}
              note={`${report.documents - report.failedDocuments} of ${report.documents} documents read`}
            />
          </div>
        )}
        <div className={cn("grid gap-6", !report && rounds.length === 0 && "lg:grid-cols-2")}>
          <Section
            id="ai-alone"
            title="AI alone, before any human correction"
            note={report ? `${report.model}, measured ${formatDate(report.measuredAt)}` : undefined}
          >
            {report ? (
              <Table>
                <TableBody>
                  {[
                    ["Documents read", `${report.documents - report.failedDocuments} of ${report.documents}`],
                    ["Values correct", share(report.totals.fieldsCorrect, report.totals.fieldsTotal)],
                    ["Failed readings", String(report.failedDocuments)],
                    ["Problems found, out of all real problems (recall)", foundOf(report.totals.findings)],
                    ["Reported problems that were real (precision)", correctOf(report.totals.findings)],
                    ["Reported by mistake (false positives)", String(report.totals.findings.incorrect)],
                    ["Missed (false negatives)", String(report.totals.findings.missed)],
                    ["Missing documents found (recall)", foundOf(report.totals.missingDocuments)],
                    [
                      "Documents reported missing that were missing (precision)",
                      correctOf(report.totals.missingDocuments),
                    ],
                    ["AI time per case", seconds(report.averageCaseMs)],
                    ["Paid-tier cost of the whole run", cost(report.costUsd)],
                  ].map(([label, value]) => (
                    <TableRow key={label}>
                      <TableCell className="w-1/2 whitespace-normal">{label}</TableCell>
                      <TableCell className="tabular-nums">{value}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <EmptyState icon={Bot} title="Not measured yet">
                Run <code className="font-mono text-xs">npm run eval:extraction</code>. Its saved result appears here.
              </EmptyState>
            )}
          </Section>
          {rounds.length === 0 ? (
            <Section id="comparison" title="By hand compared with AI help">
              <EmptyState
                icon={Timer}
                title={
                  inProgress ? `${inProgress} timed ${inProgress === 1 ? "case" : "cases"} saved` : "No timed cases yet"
                }
              >
                A round is {ROUND_LENGTH} cases, half by hand and half with AI help. Results appear when a round is
                complete.
              </EmptyState>
            </Section>
          ) : (
            rounds.map((summary) => <RoundResult key={`${summary.participant}-${summary.round}`} summary={summary} />)
          )}
        </div>
        <Section id="limits" title="What these numbers do not show">
          <ul className="grid list-disc gap-x-10 gap-y-2 py-5 pr-5 pl-9 text-muted-foreground marker:text-solar lg:grid-cols-2">
            <li>
              This is a small matched-pair test. It is directional, not a statistically conclusive production study.
            </li>
            <li>The documents are synthetic, in English, and simpler than many real bills and passbooks.</li>
            <li>There are 12 cases, so one mistake moves a percentage noticeably.</li>
            <li>Each pair has the same kind of problem, but the two cases are not identical.</li>
            <li>A participant who built the product knows what to look for, by hand and with AI.</li>
            <li>The same team wrote the cases, their answers and the checks.</li>
            <li>Missing documents are found by a fixed rule, not by the AI.</li>
          </ul>
        </Section>
      </div>
    </>
  );
}
