import { Bot } from "lucide-react";
import { Disclosure } from "@/components/disclosure";
import { Metric } from "@/components/metric-strip";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import { describeExtractionError } from "@/modules/document-intelligence/model";
import { accuracyByDocument, missingDocumentMatrix } from "../analysis";
import { documentLabel, precision, recall, seconds, share, subjectLabel, usd } from "../format";
import type { ExtractionReport } from "../reports";
import { MeasureRow } from "./evidence";
import { Headline } from "./headline";

/** The AI without a person, from the first complete run, and every run saved since. */
export function AiAlone({ reports, invalid }: { reports: ExtractionReport[]; invalid: number }) {
  const baseline = reports[0];
  if (!baseline) {
    return (
      <Section id="ai-alone" title="AI alone, before any human review">
        <EmptyState icon={Bot} title="Not measured yet">
          Run <code className="font-mono text-xs">npm run eval:extraction</code>. Its saved result appears here.
          {invalid > 0 && ` ${invalid} saved result ${invalid === 1 ? "file is" : "files are"} not valid.`}
        </EmptyState>
      </Section>
    );
  }
  const { totals } = baseline;
  const missing = missingDocumentMatrix(totals.cases, totals.missingDocuments);
  return (
    <>
      <Section
        id="ai-alone"
        title="AI alone, before any human review"
        note={`First complete run, ${formatDate(baseline.measuredAt)}, ${baseline.model}, prompt ${baseline.promptVersion}`}
      >
        <Headline>
          <Metric label="Values read correctly" value={`${totals.fieldsCorrect} of ${totals.fieldsTotal}`} note="Without a person" />
          <Metric
            label="Real problems found"
            value={`${totals.findings.found} of ${totals.findings.found + totals.findings.missed}`}
            note="By fixed rules, from what the AI read"
          />
          <Metric label="Documents not read" value={`${baseline.failedDocuments} of ${baseline.documents}`} note="AI failure rate" />
          <Metric label="AI time per case" value={seconds(baseline.averageCaseMs)} note="Average, without any review" />
        </Headline>
        <Table>
          <TableBody>
            <MeasureRow label="Values correct" value={share(totals.fieldsCorrect, totals.fieldsTotal)} />
            {Object.entries(accuracyByDocument(baseline.fieldAccuracy)).map(([type, { correct, total }]) => (
              <MeasureRow key={type} label={documentLabel(type)} value={share(correct, total)} />
            ))}
            <MeasureRow label="Reported problems that were real (precision)" value={precision(totals.findings)} />
            <MeasureRow label="Real problems that were reported (recall)" value={recall(totals.findings)} />
            <MeasureRow label="Missing documents: precision" value={precision(totals.missingDocuments)} />
            <MeasureRow label="Missing documents: recall" value={recall(totals.missingDocuments)} />
            <MeasureRow
              label="Missing documents: every decision"
              value={
                <ul>
                  <li>{missing.truePositives} true positives</li>
                  <li>{missing.falsePositives} false positives</li>
                  <li>{missing.trueNegatives} true negatives</li>
                  <li>{missing.falseNegatives} false negatives</li>
                </ul>
              }
            />
            <MeasureRow label="AI processing time per case" value={seconds(baseline.averageCaseMs)} />
          </TableBody>
        </Table>
        <Disclosure label="Values correct, field by field">
          <Table>
            <TableBody>
              {Object.entries(baseline.fieldAccuracy).map(([field, { correct, total }]) => (
                <MeasureRow key={field} label={subjectLabel(field)} value={share(correct, total)} />
              ))}
            </TableBody>
          </Table>
        </Disclosure>
      </Section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Section id="ai-failures" title="What the AI got wrong on its own">
          <Table>
            <TableBody>
              <MeasureRow label="AI failure rate: documents it could not read" value={share(baseline.failedDocuments, baseline.documents)} />
              {Object.entries(baseline.failures).map(([code, count]) => (
                <MeasureRow key={code} label={describeExtractionError(code)} value={count} />
              ))}
              <MeasureRow label="Wrong values" value={totals.fieldsTotal - totals.fieldsCorrect} />
              <MeasureRow label="Problems reported by mistake (false positives)" value={totals.findings.incorrect} />
              <MeasureRow label="Problems missed (false negatives)" value={totals.findings.missed} />
            </TableBody>
          </Table>
        </Section>
        <Section id="ai-cost" title="Cost of the run">
          <Table>
            <TableBody>
              <MeasureRow label="Input tokens" value={baseline.inputTokens.toLocaleString("en-IN")} />
              <MeasureRow label="Output tokens" value={baseline.outputTokens.toLocaleString("en-IN")} />
              <MeasureRow label="Price of the run" value={usd(baseline.costUsd)} kind="estimated" />
              <MeasureRow
                label="Price per case"
                value={usd(baseline.costUsd === null || totals.cases === 0 ? null : baseline.costUsd / totals.cases)}
                kind="estimated"
              />
            </TableBody>
          </Table>
          <p className="border-t bg-muted/50 px-5 py-4 text-muted-foreground">
            Tokens are counted by Google. The price uses Google&apos;s paid list price of 26 December 2026, even if the
            run was free.
          </p>
        </Section>
      </div>

      {(reports.length > 1 || invalid > 0) && (
        <Section id="ai-runs" title="Every saved AI run" note="The first complete run is the baseline">
          <Table>
            <TableHeader>
              <TableRow>
                {["Date", "Model and prompt", "Dataset and scoring", "Values correct", "Problems found", "AI time"].map((head) => (
                  <TableHead key={head}>{head}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {reports.map((report) => (
                <TableRow key={report.measuredAt}>
                  <TableCell>{formatDate(report.measuredAt)}</TableCell>
                  <TableCell className="whitespace-normal">{`${report.model}, ${report.promptVersion}`}</TableCell>
                  <TableCell>{`${report.datasetVersion}, version ${report.scoringVersion}`}</TableCell>
                  <TableCell>{share(report.totals.fieldsCorrect, report.totals.fieldsTotal)}</TableCell>
                  <TableCell>{recall(report.totals.findings)}</TableCell>
                  <TableCell>{seconds(report.averageCaseMs)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {invalid > 0 && (
            <p className="border-t px-5 py-4 text-muted-foreground">
              {invalid} saved result {invalid === 1 ? "file is" : "files are"} damaged or not valid and not shown.
            </p>
          )}
        </Section>
      )}
    </>
  );
}
