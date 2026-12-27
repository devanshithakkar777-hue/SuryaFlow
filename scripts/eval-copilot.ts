/**
 * Measures the copilot on synthetic questions and cases. It reads no database and no document benchmark.
 *
 *   npm run eval:copilot -- rules          without a key: fixed phrases and facts, a few seconds
 *   npm run eval:copilot                   everything, with real Gemini calls, about 9 minutes
 *   npm run eval:copilot -- score <file>   after a person marks each shown sentence "supported": true or false
 *
 * Calls are spaced out to stay under free-tier limits, which is most of the running time and is not
 * counted as latency. A failed call counts as wrong.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { setTimeout } from "node:timers/promises";
import { FACT_CASES } from "../evaluation/copilot/cases";
import { QUESTIONS, type LabelledQuestion } from "../evaluation/copilot/questions";
import { understandQuestion, wordSummary, type ModelCall } from "@/modules/copilot/answer";
import type { SummaryCheck } from "@/modules/copilot/check-summary";
import { createGeminiTextModel } from "@/modules/copilot/gemini";
import { COPILOT_PROMPT_VERSION } from "@/modules/copilot/prompt";
import { matchPhrase, understandWithModel, type Understood } from "@/modules/copilot/understand";

const CALL_INTERVAL_MS = 6_000;

const ratio = (part: number, whole: number) =>
  `${part} of ${whole}${whole ? ` (${((part / whole) * 100).toFixed(1)}%)` : ""}`;

const isRight = (question: LabelledQuestion, answer: Understood | null) =>
  answer?.intent === question.intent &&
  (question.mine === undefined || answer.mine === question.mine) &&
  // Nobody is looked up for a declined question, so its subject does not matter.
  (question.intent === "unsupported" || answer.subject.toLowerCase().replace(/'s$/, "") === (question.subject ?? "").toLowerCase());

function measureRules() {
  const matched = QUESTIONS.map((question) => ({ question, answer: matchPhrase(question.text) })).filter((row) => row.answer);
  const right = matched.filter((row) => isRight(row.question, row.answer)).length;
  console.log(`Fixed phrases recognised ${ratio(matched.length, QUESTIONS.length)} questions, right for ${ratio(right, matched.length)}`);

  const statements = FACT_CASES.flatMap((item) => {
    const book = item.build();
    const text = book.facts.map((fact) => book.reveal(fact.text)).join("\n");
    return [
      ...item.mustState.map((expected) => ({ item: item.name, expected, ok: text.includes(expected) })),
      ...item.mustNotState.map((expected) => ({ item: item.name, expected: `not: ${expected}`, ok: !text.includes(expected) })),
    ];
  });
  const correct = statements.filter((statement) => statement.ok).length;
  console.log(`Expected facts correct: ${ratio(correct, statements.length)}, in ${FACT_CASES.length} cases`);
  for (const wrong of statements.filter((statement) => !statement.ok)) console.log(`  ${wrong.item}: ${wrong.expected}`);
  return {
    phrases: { questions: QUESTIONS.length, matched: matched.length, right },
    facts: { statements: statements.length, correct },
  };
}

const latency = (calls: ModelCall[]) => {
  const times = calls.map((call) => call.durationMs).sort((a, b) => a - b);
  return { medianMs: times[Math.floor((times.length - 1) / 2)], slowestMs: times.at(-1) };
};

async function measureModel() {
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set. Add it to .env.local, or run with: rules");
  const model = createGeminiTextModel(process.env.GEMINI_API_KEY, process.env.GEMINI_MODEL || undefined);
  const calls: ModelCall[] = [];
  const context = { model, onModelCall: (call: ModelCall) => void calls.push(call) };

  const questions = [];
  for (const question of QUESTIONS) {
    const next = setTimeout(CALL_INTERVAL_MS);
    // Straight to the model, so fixed phrases do not raise its score.
    const answer = await understandQuestion(context, (ask) => understandWithModel(ask, question.text));
    questions.push({ ...question, answer: answer.ok ? answer.value : answer.failure, right: answer.ok && isRight(question, answer.value) });
    process.stdout.write(".");
    await next;
  }

  const summaries = [];
  for (const item of FACT_CASES) {
    const next = setTimeout(CALL_INTERVAL_MS);
    const book = item.build();
    let check: SummaryCheck | undefined;
    const result = await wordSummary(context, item.intent, book.facts, (value) => { check = value; });
    const sentences = check && "sentences" in check ? check.sentences : [];
    summaries.push({
      case: item.name,
      shown: result.ok,
      failure: result.ok ? null : result.failure,
      facts: book.facts.map((fact) => `${fact.id} ${book.reveal(fact.text)}`),
      sentences: sentences.map((sentence) => ({
        text: book.reveal(sentence.text),
        facts: sentence.facts,
        problem: "problem" in sentence ? sentence.problem : null,
        supported: null as boolean | null,
      })),
    });
    process.stdout.write(".");
    await next;
  }
  console.log();

  const sentences = summaries.flatMap((summary) => summary.sentences);
  const passed = sentences.filter((sentence) => !sentence.problem).length;
  const right = questions.filter((question) => question.right).length;
  const failed = calls.filter((call) => !["ok", "failed_check"].includes(call.outcome)).length;
  const shown = summaries.filter((summary) => summary.shown).length;
  const timing = {
    understand: latency(calls.filter((call) => call.purpose === "understand")),
    wording: latency(calls.filter((call) => call.purpose === "wording")),
  };
  console.log(`Model recognised the question and customer: ${ratio(right, questions.length)}`);
  for (const wrong of questions.filter((question) => !question.right)) console.log(`  "${wrong.text}": ${JSON.stringify(wrong.answer)}`);
  console.log(`Summary sentences that passed every check: ${ratio(passed, sentences.length)}`);
  console.log(`Summaries shown: ${ratio(shown, summaries.length)}`);
  console.log(`Failed calls: ${ratio(failed, calls.length)}`);
  console.log(`Recognising: median ${timing.understand.medianMs} ms, slowest ${timing.understand.slowestMs} ms`);
  console.log(`Wording: median ${timing.wording.medianMs} ms, slowest ${timing.wording.slowestMs} ms`);
  return { provider: model.provider, model: model.model, promptVersion: COPILOT_PROMPT_VERSION, timing, calls, questions, summaries };
}

function scoreMarked(file: string) {
  const report = JSON.parse(readFileSync(file, "utf8")) as Awaited<ReturnType<typeof measureModel>>;
  const shown = report.summaries.filter((summary) => summary.shown).flatMap((summary) => summary.sentences);
  const unmarked = shown.filter((sentence) => typeof sentence.supported !== "boolean").length;
  if (unmarked > 0) throw new Error(`${unmarked} shown sentences are not marked yet`);
  console.log(`Unsupported claims: ${ratio(shown.filter((sentence) => !sentence.supported).length, shown.length)} shown sentences`);
}

async function main() {
  const [mode, file] = process.argv.slice(2);
  if (mode === "score") return scoreMarked(file);
  const rules = measureRules();
  if (mode === "rules") return;
  const report = { measuredAt: new Date().toISOString(), rules, ...(await measureModel()) };
  mkdirSync("evaluation/copilot/results", { recursive: true });
  const path = `evaluation/copilot/results/${report.measuredAt.replace(/[:.]/g, "-")}.json`;
  writeFileSync(path, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Saved to ${path}. Mark each shown sentence as supported or not, then run: score ${path}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
