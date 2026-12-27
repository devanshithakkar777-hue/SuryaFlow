/**
 * Measures the AI alone, with no human correction, on the synthetic benchmark cases.
 * It makes real calls and writes what it measured to benchmark/results. If any document could
 * not be read, those fields count as wrong and the file says so.
 *
 * The console and extraction-*.json hold scores only, so a participant can run this before the
 * timed cases. answers-*.json holds the expected values: do not open it before then.
 * Improve the prompt or rules on the practice cases only. Tuning on the 12 cases would inflate their score.
 *
 *   npm run eval:extraction                       all 12 cases, about 3 minutes
 *   npm run eval:extraction -- practice           the 2 practice cases, with every misreading, not saved
 *   npm run eval:extraction -- A1 B3              only these cases, not saved
 *   GEMINI_MODEL=gemini-3.8-flash npm run eval:extraction
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { setTimeout } from "node:timers/promises";
import { SCORING_VERSION } from "@/modules/benchmark/analysis";
import { loadDataset } from "@/modules/benchmark/dataset";
import { runCase } from "@/modules/benchmark/run-case";
import { scoreCase, totalScores } from "@/modules/benchmark/scoring";
import { CONTRACT_VERSION } from "@/modules/document-intelligence/extraction-contract";
import { createGeminiModel } from "@/modules/document-intelligence/gemini";
import { PROMPT_VERSION } from "@/modules/document-intelligence/prompt";

/** Cases start at least this far apart, to stay under free-tier request limits. Not counted as AI time. */
const CASE_INTERVAL_MS = 15_000;

const percent = (value: number | null) => (value === null ? "n/a" : `${(value * 100).toFixed(1)}%`);

async function main() {
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set. See .env.example.");
  const model = createGeminiModel(process.env.GEMINI_API_KEY, process.env.GEMINI_MODEL || undefined);
  const dataset = await loadDataset();
  const wanted = process.argv.slice(2);
  const practice = wanted.includes("practice");
  const cases = practice ? dataset.demo : wanted.length ? dataset.cases.filter((item) => wanted.includes(item.code)) : dataset.cases;
  if (cases.length === 0) throw new Error("No such case");

  const results = [];
  for (const [index, item] of cases.entries()) {
    const nextStart = Date.now() + CASE_INTERVAL_MS;
    const run = await runCase(model, item, dataset.referenceDate);
    const score = scoreCase(item, run.submission);
    results.push({ case: item.code, quality: item.quality, run, score });
    console.log(`Case ${index + 1} of ${cases.length} done, AI time ${(run.ms / 1000).toFixed(1)} s`);
    if (practice) {
      for (const field of score.fields.filter((candidate) => !candidate.correct)) {
        console.log(`  ${field.document}.${field.field}: "${field.actual}" instead of "${field.expected}"`);
      }
      if (score.missed.length) console.log(`  Problems missed: ${score.missed.join(", ")}`);
      if (score.incorrect.length) console.log(`  Not a problem: ${score.incorrect.join(", ")}`);
    }
    if (index < cases.length - 1) await setTimeout(Math.max(0, nextStart - Date.now()));
  }

  const totals = totalScores(results.map((result) => result.score));
  const errors = results.flatMap((result) => result.run.documents).flatMap((document) => document.error ?? []);
  const failedDocuments = errors.length;
  const failures = Object.fromEntries([...new Set(errors)].map((code) => [code, errors.filter((error) => error === code).length]));
  const fieldAccuracy: Record<string, { correct: number; total: number }> = {};
  for (const field of results.flatMap((result) => result.score.fields)) {
    const count = (fieldAccuracy[`${field.document}.${field.field}`] ??= { correct: 0, total: 0 });
    count.total += 1;
    if (field.correct) count.correct += 1;
  }
  const report = {
    measuredAt: new Date().toISOString(),
    datasetVersion: dataset.version,
    scoringVersion: SCORING_VERSION,
    provider: model.provider,
    model: model.model,
    promptVersion: PROMPT_VERSION,
    contractVersion: CONTRACT_VERSION,
    documents: results.reduce((sum, result) => sum + result.run.documents.length, 0),
    failedDocuments,
    failures,
    totals,
    fieldAccuracy,
    averageCaseMs: Math.round(results.reduce((sum, result) => sum + result.run.ms, 0) / results.length),
    inputTokens: results.reduce((sum, result) => sum + result.run.inputTokens, 0),
    outputTokens: results.reduce((sum, result) => sum + result.run.outputTokens, 0),
    costUsd: results.some((result) => result.run.costUsd === null)
      ? null
      : results.reduce((sum, result) => sum + (result.run.costUsd ?? 0), 0),
  };

  console.log(`\nFields correct       ${totals.fieldsCorrect}/${totals.fieldsTotal} (${percent(totals.fieldsCorrect / totals.fieldsTotal)})`);
  console.log(`Problems             precision ${percent(totals.findings.precision)}, recall ${percent(totals.findings.recall)}, false positives ${totals.findings.incorrect}, false negatives ${totals.findings.missed}`);
  console.log(`Missing documents    precision ${percent(totals.missingDocuments.precision)}, recall ${percent(totals.missingDocuments.recall)}`);
  console.log(`Average time a case  ${(report.averageCaseMs / 1000).toFixed(1)} s`);
  console.log(`Paid-tier cost       ${report.costUsd === null ? "unknown for this model" : `USD ${report.costUsd.toFixed(4)}`}`);
  console.log(`Failed readings      ${failedDocuments} of ${report.documents}${failedDocuments ? ` ${JSON.stringify(failures)}. Their fields count as wrong.` : ""}`);
  console.log("\nCorrect values by field");
  for (const [field, { correct, total }] of Object.entries(fieldAccuracy)) console.log(`  ${field.padEnd(40)} ${correct}/${total}`);

  if (wanted.length) return;
  mkdirSync("benchmark/results", { recursive: true });
  const stamp = report.measuredAt.replace(/[:.]/g, "-");
  const save = (name: string, content: unknown) => {
    writeFileSync(`benchmark/results/${name}`, `${JSON.stringify(content, null, 2)}\n`);
    console.log(`Saved benchmark/results/${name}`);
  };
  console.log("");
  save(`extraction-${stamp}.json`, report);
  save(`answers-${stamp}.json`, results);
  console.log("The answers file contains the expected values. Do not open it before your timed cases.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
