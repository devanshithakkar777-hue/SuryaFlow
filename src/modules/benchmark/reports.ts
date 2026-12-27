import { z } from "zod";

const count = z.int().nonnegative();
const detection = z.object({
  found: count,
  missed: count,
  incorrect: count,
  precision: z.number().min(0).max(1).nullable(),
  recall: z.number().min(0).max(1).nullable(),
});
const share = z
  .object({ correct: count, total: count })
  .refine(({ correct, total }) => correct <= total, "More correct values than values");

const reportSchema = z
  .object({
    measuredAt: z.iso.datetime(),
    datasetVersion: z.string(),
    /** Runs saved before scoring had a version used the rules now called version 1. */
    scoringVersion: z.string().default("1"),
    provider: z.string(),
    model: z.string(),
    promptVersion: z.string(),
    documents: count,
    failedDocuments: count,
    failures: z.record(z.string(), count),
    totals: z.object({
      cases: count,
      fieldsCorrect: count,
      fieldsTotal: count,
      findings: detection,
      missingDocuments: detection,
    }),
    /** Correct values by document.field. */
    fieldAccuracy: z.record(z.string(), share),
    averageCaseMs: z.number().nonnegative(),
    inputTokens: count,
    outputTokens: count,
    costUsd: z.number().nonnegative().nullable(),
  })
  .refine((report) => report.failedDocuments <= report.documents, "More failed documents than documents")
  .refine((report) => report.totals.fieldsCorrect <= report.totals.fieldsTotal, "More correct values than values");

/** One saved run of `npm run eval:extraction`: the AI alone, without a person. */
export type ExtractionReport = z.infer<typeof reportSchema>;

/** The runs in order of measurement, and how many files are damaged or edited into something impossible. */
export function parseReports(files: readonly string[]): { reports: ExtractionReport[]; invalid: number } {
  const reports = files.flatMap((text) => {
    try {
      return [reportSchema.parse(JSON.parse(text))];
    } catch {
      return [];
    }
  });
  return {
    reports: reports.sort((a, b) => a.measuredAt.localeCompare(b.measuredAt)),
    invalid: files.length - reports.length,
  };
}
