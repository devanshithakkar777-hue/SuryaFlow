import { Disclosure } from "@/components/disclosure";
import { Metric } from "@/components/metric-strip";
import { Section } from "@/components/section";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { FailureExample, RoundAnalysis } from "../analysis";
import { describeRange, describeSaving, documentLabel, precision, recall, seconds, share, subjectLabel, usd } from "../format";
import { ROUND_LENGTH } from "../schedule";
import type { MethodSummary, RoundSummary } from "../summary";
import { Breakdown } from "./breakdown";
import { Evidence, MeasureRow } from "./evidence";
import { Headline } from "./headline";
import { TimeComparison } from "./time-comparison";

const foundOf = ({ findings }: MethodSummary) => `${findings.found} of ${findings.found + findings.missed}`;

/** One person's finished round: the time first, then how good the results were, then what went wrong. */
export function RoundResult({ summary, analysis }: { summary: RoundSummary; analysis: RoundAnalysis }) {
  const { manual, assisted, corrections } = summary;
  const { effort, elapsed, review } = analysis;
  const id = `round-${summary.participant}-${summary.round}`.replace(/\s/g, "-");
  const row = (label: string, value: (method: MethodSummary, name: "manual" | "assisted") => string | null) => ({
    label,
    values: [manual && value(manual, "manual"), assisted && value(assisted, "assisted")],
  });
  const documentTypes = Object.keys({ ...analysis.accuracyByDocument.manual, ...analysis.accuracyByDocument.assisted });

  return (
    <>
      <Section
        id={`${id}-time`}
        title={`Time: ${summary.participant}, round ${summary.round}`}
        note={
          <span className="flex items-center gap-2">
            {`${summary.trials} of ${ROUND_LENGTH} cases, ${effort?.pairs ?? 0} matched pairs`}
            <Evidence kind="small" />
          </span>
        }
      >
        {manual && assisted && (
          <>
            <Headline>
              <Metric label="Time per case with AI help" value={seconds(assisted.averageTotalMs)} note={`${seconds(manual.averageTotalMs)} by hand`} />
              <Metric
                label="Values correct with AI help"
                value={`${assisted.fieldsCorrect} of ${assisted.fieldsTotal}`}
                note={`${manual.fieldsCorrect} of ${manual.fieldsTotal} by hand`}
              />
              <Metric label="Real problems found with AI help" value={foundOf(assisted)} note={`${foundOf(manual)} by hand`} />
              <Metric
                label="AI values the person changed"
                value={corrections ? `${corrections.fields} of ${corrections.fieldsShown}` : "Not measured"}
                note="During review"
              />
            </Headline>
            <TimeComparison manual={manual} assisted={assisted} summary={summary} />
          </>
        )}
        <Table>
          <TableBody>
            <MeasureRow label="By hand: person's time per case" value={manual && seconds(manual.averageHumanMs)} />
            <MeasureRow label="With AI help: person's review time per case" value={assisted && seconds(assisted.averageHumanMs)} />
            <MeasureRow label="With AI help: AI processing time per case" value={assisted && seconds(assisted.averageAiMs)} />
            <MeasureRow label="With AI help: total elapsed time per case" value={assisted && seconds(assisted.averageTotalMs)} />
            <MeasureRow
              label="Time saved"
              how="(time by hand − review and AI time) ÷ time by hand"
              value={elapsed && <strong className="font-semibold">{describeSaving(elapsed)}</strong>}
            />
            <MeasureRow label="Average time saved when any one pair is left out" value={elapsed && describeRange(elapsed)} />
            <MeasureRow
              label="Human effort saved"
              how="(time by hand − review time) ÷ time by hand"
              value={effort && <strong className="font-semibold">{describeSaving(effort)}</strong>}
            />
          </TableBody>
        </Table>
        <div className="space-y-1.5 border-t bg-muted/50 px-5 py-4 text-muted-foreground">
          <p>
            Familiarity: {summary.familiarity.join("; ")}.
            {summary.round > 1 && " These cases had been seen in an earlier round."}
            {analysis.pairsWithoutTime > 0 && ` ${analysis.pairsWithoutTime} pairs are left out because a time is missing.`}
          </p>
          <p>
            AI used: {analysis.versions.map(({ model, promptVersion }) => `${model}, prompt ${promptVersion}`).join("; ") || "none"}.
            {analysis.versions.length > 1 && " It changed during the round, so the cases are not fully comparable."}
          </p>
        </div>
      </Section>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Section id={`${id}-quality`} title="Quality of the finished cases" note="After the person's work, with both methods">
          <Breakdown
            columns={["By hand", "With AI help"]}
            groups={[
              {
                title: "Values",
                rows: [
                  row("Correct", (method) => share(method.fieldsCorrect, method.fieldsTotal)),
                  ...documentTypes.map((type) =>
                    row(documentLabel(type), (_, name) => {
                      const count = analysis.accuracyByDocument[name][type];
                      return count ? share(count.correct, count.total) : null;
                    }),
                  ),
                  row("Wrong: left empty", (_, name) => String(analysis.valueErrors[name].leftEmpty)),
                  row("Wrong: different value", (_, name) => String(analysis.valueErrors[name].differentValue)),
                  row("Wrong: not on the document", (_, name) => String(analysis.valueErrors[name].notOnDocument)),
                ],
              },
              {
                title: "Problems",
                rows: [
                  row("Reported problems that were real (precision)", (method) => precision(method.findings)),
                  row("Real problems that were reported (recall)", (method) => recall(method.findings)),
                  row("Reported by mistake (false positives)", (method) => String(method.findings.incorrect)),
                  row("Missed (false negatives)", (method) => String(method.findings.missed)),
                ],
              },
              {
                title: "Missing documents",
                rows: [
                  row("Reported missing and really missing (precision)", (method) => precision(method.missingDocuments)),
                  row("Really missing and reported (recall)", (method) => recall(method.missingDocuments)),
                  row("Correctly not reported (true negatives)", (_, name) =>
                    String(analysis.missingDocuments[name].trueNegatives),
                  ),
                ],
              },
            ]}
          />
        </Section>

        <Section id={`${id}-review`} title="What the person's review changed" note="Cases with AI help">
          <Table>
            <TableBody>
              <MeasureRow label="AI value was right and kept" value={review?.kept} />
              <MeasureRow label="AI value was wrong and corrected" value={review?.corrected} />
              <MeasureRow label="AI value was wrong and not noticed" value={review?.missed} />
              <MeasureRow label="AI value was right and made wrong" value={review?.madeWrong} />
              <MeasureRow
                label="Human correction rate: AI values the person changed"
                value={corrections && share(corrections.fields, corrections.fieldsShown)}
              />
              <MeasureRow label="Problem marks added or removed" value={corrections?.findings} />
              <MeasureRow label="AI failure rate: documents it could not read" value={assisted && share(summary.failedDocuments, analysis.assistedDocuments)} />
              <MeasureRow label="Paid price of these AI runs" value={usd(summary.assistedCostUsd)} kind="estimated" />
            </TableBody>
          </Table>
        </Section>

      </div>

      <Failures id={`${id}-failures`} failures={analysis.failures} />
    </>
  );
}

function Failures({ id, failures }: { id: string; failures: FailureExample[] }) {
  return (
    <Section id={id} title="Every mistake in the finished cases" note={<Evidence kind="synthetic" />}>
      {failures.length === 0 ? (
        <p className="px-5 py-5 text-muted-foreground">No wrong values, missed problems or false reports in this round.</p>
      ) : failures.length > 10 ? (
        <Disclosure label={`Show all ${failures.length} mistakes`}>
          <FailureTable failures={failures} />
        </Disclosure>
      ) : (
        <FailureTable failures={failures} />
      )}
    </Section>
  );
}

function FailureTable({ failures }: { failures: FailureExample[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Case</TableHead>
          <TableHead>Method</TableHead>
          <TableHead>What went wrong</TableHead>
          <TableHead>Known answer</TableHead>
          <TableHead>Final answer</TableHead>
          <TableHead>AI proposed</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {failures.map((failure) => (
          <TableRow key={`${failure.caseCode}-${failure.kind}-${failure.subject}`}>
            <TableCell>{failure.caseCode}</TableCell>
            <TableCell>{failure.method === "manual" ? "By hand" : "With AI help"}</TableCell>
            <TableCell className="whitespace-normal">
              {{ value: "Wrong value", missed: "Problem missed", incorrect: "Not a real problem" }[failure.kind]}.{" "}
              {subjectLabel(failure.subject)}
            </TableCell>
            <TableCell className="whitespace-normal">{failure.kind === "value" ? (failure.expected ?? "Not on the document") : ""}</TableCell>
            <TableCell className="whitespace-normal">{failure.kind === "value" ? (failure.actual ?? "Left empty") : ""}</TableCell>
            <TableCell className="whitespace-normal">
              {failure.kind === "value" && failure.method === "assisted" ? (failure.ai ?? "Nothing") : ""}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
