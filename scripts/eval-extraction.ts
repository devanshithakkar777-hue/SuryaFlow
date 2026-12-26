/**
 * Measures the AI alone, with no human correction, on the synthetic benchmark cases.
 * It makes real calls and writes what it measured to benchmark/results. If any document could
 * not be read, those fields count as wrong and the file says so.
 *
 *   npm run eval:extraction                       all 12 cases
 *   npm run eval:extraction -- A1 B3              only these cases, not saved
 *   GEMINI_MODEL=gemini-3.8-flash npm run eval:extraction
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { loadDataset } from "@/modules/benchmark/dataset";
import { runCase } from "@/modules/benchmark/run-case";
import { scoreCase, totalScores } from "@/modules/benchmark/scoring";
import { CONTRACT_VERSION } from "@/modules/document-intelligence/extraction-contract";
import { createGeminiModel } from "@/modules/document-intelligence/gemini";
import { PROMPT_VERSION } from "@/modules/document-intelligence/prompt";

const percent = (value: number | null) => (value === null ? "n/a" : `${(value * 100).toFixed(1)}%`);

async function main() {
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set. See .env.example.");
  const model = createGeminiModel(process.env.GEMINI_API_KEY, process.env.GEMINI_MODEL || undefined);
  const dataset = await loadDataset();
  const wanted = process.argv.slice(2);
  const cases = wanted.length ? dataset.cases.filter((item) => wanted.includes(item.code)) : dataset.cases;
  if (cases.length === 0) throw new Error("No such case");

  const results = [];
  for (const item of cases) {
    const run = await runCase(model, item, dataset.referenceDate);
    const score = scoreCase(item, run.submission);
    results.push({ case: item.code, quality: item.quality, run, score });
    const wrong = score.fields.filter((field) => !field.correct);
    const errors = run.documents.flatMap((document) => (document.error ? [`${document.type}: ${document.error}`] : []));
    console.log(
      `${item.code}  ${score.fields.length - wrong.length}/${score.fields.length} fields  ` +
        `${(run.ms / 1000).toFixed(1)} s  missed [${score.missed.join(", ")}]  incorrect [${score.incorrect.join(", ")}]` +
        (errors.length ? `  FAILED ${errors.join(", ")}` : ""),
    );
    for (const field of wrong) console.log(`      ${field.document}.${field.field}: "${field.actual}" instead of "${field.expected}"`);
  }

  const totals = totalScores(results.map((result) => result.score));
  const failedDocuments = results.flatMap((result) => result.run.documents).filter((document) => document.error).length;
  const report = {
    measuredAt: new Date().toISOString(),
    datasetVersion: dataset.version,
    provider: model.provider,
    model: model.model,
    promptVersion: PROMPT_VERSION,
    contractVersion: CONTRACT_VERSION,
    documents: results.reduce((sum, result) => sum + result.run.documents.length, 0),
    failedDocuments,
    totals,
    averageCaseMs: Math.round(results.reduce((sum, result) => sum + result.run.ms, 0) / results.length),
    inputTokens: results.reduce((sum, result) => sum + result.run.inputTokens, 0),
    outputTokens: results.reduce((sum, result) => sum + result.run.outputTokens, 0),
    costUsd: results.some((result) => result.run.costUsd === null)
      ? null
      : results.reduce((sum, result) => sum + (result.run.costUsd ?? 0), 0),
    cases: results,
  };

  console.log(`\nFields correct       ${totals.fieldsCorrect}/${totals.fieldsTotal} (${percent(totals.fieldsCorrect / totals.fieldsTotal)})`);
  console.log(`Problems             precision ${percent(totals.findings.precision)}, recall ${percent(totals.findings.recall)}, incorrect ${totals.findings.incorrect}`);
  console.log(`Missing documents    precision ${percent(totals.missingDocuments.precision)}, recall ${percent(totals.missingDocuments.recall)}`);
  console.log(`Average time a case  ${(report.averageCaseMs / 1000).toFixed(1)} s`);
  console.log(`Paid-tier cost       ${report.costUsd === null ? "unknown for this model" : `USD ${report.costUsd.toFixed(4)}`}`);
  if (failedDocuments) console.log(`WARNING: ${failedDocuments} documents could not be read. Their fields count as wrong.`);

  if (wanted.length) return;
  mkdirSync("benchmark/results", { recursive: true });
  const file = `benchmark/results/extraction-${report.measuredAt.replace(/[:.]/g, "-")}.json`;
  writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Saved ${file}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
