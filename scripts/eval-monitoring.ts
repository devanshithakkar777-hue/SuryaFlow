/**
 * Measures the attention rules on the synthetic monitoring cases.
 *
 *   npm run eval:monitoring
 *
 * Runs only against a local Supabase, because it adds a company whose history cannot be deleted.
 */
import { createClient } from "@supabase/supabase-js";
import { mkdirSync, writeFileSync } from "node:fs";
import type { Database } from "../src/lib/supabase/database.types";
import { MONITORING_CASES } from "../monitoring-eval/cases";
import { precision, recall, runMonitoringCases, scoreResults, type Score } from "../monitoring-eval/run";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!URL.canParse(url) || !["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("The monitoring evaluation only runs against a local Supabase. Nothing was changed.");
}

async function main() {
  const db = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY ?? "", {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const results = await runMonitoringCases(db, MONITORING_CASES);
  const { cases, byReason } = scoreResults(results);
  const percent = (value: number | null) => (value === null ? "none" : `${Math.round(value * 1000) / 10}%`);
  const line = (score: Score) =>
    `| ${score.name} | ${score.expected} | ${score.truePositives} | ${score.falsePositives} | ${score.falseNegatives} | ${percent(precision(score))} | ${percent(recall(score))} |`;
  const wrong = results.filter((result) => !result.correct);
  const report = [
    "# Monitoring rules: measured result",
    "",
    `Run on ${new Date().toISOString()} with ${results.length} synthetic cases. ${results.length - wrong.length} matched exactly.`,
    "",
    "The same design produced the rules and the expected answers. The result shows that the rules work as written,",
    "not that they suit a real installer's office. Human review time was not measured.",
    "",
    "| Measure | Expected | Found | False positives | False negatives | Precision | Recall |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...[...cases, ...byReason].map(line),
    "",
    "## Cases",
    "",
    "| Case | Situation | Expected | Actual | Explanation built by code |",
    "| --- | --- | --- | --- | --- |",
    ...results.map(({ id, what, expected, actual, explanation }) => {
      const show = (value: { state: string | null; reasons: string[] }) => [value.state ?? "not assessed", ...value.reasons].join(", ");
      return `| ${id} | ${what} | ${show(expected)} | ${show(actual)} | ${actual.state ? explanation : ""} |`;
    }),
    "",
  ].join("\n");
  mkdirSync("monitoring-eval/results", { recursive: true });
  writeFileSync("monitoring-eval/results/latest.md", report);
  console.log(report);
  if (wrong.length > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
