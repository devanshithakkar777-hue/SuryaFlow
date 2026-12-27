/**
 * An optional rewording of the explanation by a model. The rules have already decided the state
 * and the reasons; the model can only phrase them. Anything unexpected is refused, and then the
 * explanation built by code is used instead.
 *
 * The model gets no names, phone numbers, addresses, task titles or notes.
 */
import { z } from "zod";
import { formatDate } from "@/lib/format";
import { explain } from "./explanation";
import { daysBetween, type Assessment, type ConditionCode } from "./rules";

export const EXPLANATION_PROMPT_VERSION = "monitoring-2";

export const SYSTEM_INSTRUCTION = `You explain to office staff of a solar installer why one application was flagged.
Use only the facts in the JSON. Say "application", not "case". Write one to three short, plain sentences in English.
For each sentence list the ids of the conditions it rests on. Mention every condition with state "blocked".
Do not add numbers, dates, causes or events that are not in the JSON.
Do not speak of approval, eligibility, subsidy payment, promises, or what an authority decided or delayed.
A rejected document was rejected by our own staff, never by an authority.`;

/** Meaning of each code, so the model does not have to guess. */
const MEANINGS: Record<ConditionCode, string> = {
  official_deadline: "an official scheme limit is near or has passed (see due_on)",
  blocked_task: "a member of our team marked a task as blocked",
  document_conflict: "a verified document no longer matches the application",
  documents_unchecked: "verified documents have not been compared with the latest application details",
  unresolved_finding: "a document waiting for review has a serious problem",
  rejected_document: "our staff rejected a document and it has not been replaced",
  overdue_task: "a task is past its due date",
  inactive_owner: "the application owner no longer has access",
  unassigned_task: "a task has nobody assigned",
  internal_target: "the application is behind the installer's own target date",
  inactive: "no progress has been recorded for the number of days given",
  missing_evidence: "the current official stage has no evidence on file",
  missing_document: "a required document has not been uploaded",
  unverified_document: "an uploaded document has not been reviewed",
};

export function explanationFacts({ state, conditions }: Assessment, today: string) {
  return {
    state,
    conditions: conditions.map((condition, index) => ({
      id: `c${index + 1}`,
      state: condition.state,
      meaning: MEANINGS[condition.code],
      document_type: condition.documentType?.replaceAll("_", " ") ?? null,
      due_on: condition.dueOn ? formatDate(condition.dueOn) : null,
      days_since_it_began: condition.since ? Math.max(daysBetween(condition.since, today), 0) : null,
    })),
  };
}
export type ExplanationFacts = ReturnType<typeof explanationFacts>;

export const explanationSchema = z.strictObject({
  sentences: z
    .array(z.strictObject({ text: z.string().trim().min(10).max(300), condition_ids: z.array(z.string()).min(1) }))
    .min(1)
    .max(3),
});

/** The same shape as a JSON schema, which the provider needs. */
export const ANSWER_FORMAT = {
  type: "object",
  additionalProperties: false,
  required: ["sentences"],
  properties: {
    sentences: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["text", "condition_ids"],
        properties: { text: { type: "string" }, condition_ids: { type: "array", items: { type: "string" } } },
      },
    },
  },
};

const FORBIDDEN =
  /\b(approv\w*|eligib\w*|entitle\w*|guarante\w*|promis\w*|sanction\w*|subsid\w*|payment\w*|refus\w*|den(y|ied)|probabl\w*|likely|will)\b/i;
const AUTHORITY = /\b(discom|government|ministry|mnre|portal|authorit\w*|utility)\b/i;
const NUMBER_WORDS = ["two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const MONTHS = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i;

/** Why an answer cannot be shown, or null when it passes every check. */
export function findProblem(answer: z.infer<typeof explanationSchema>, facts: ExplanationFacts): string | null {
  const byId = new Map(facts.conditions.map((condition) => [condition.id, condition]));
  const cited = new Set(answer.sentences.flatMap((sentence) => sentence.condition_ids));
  for (const id of cited) if (!byId.has(id)) return "unknown_condition";
  for (const condition of facts.conditions) {
    if (condition.state === "blocked" && !cited.has(condition.id)) return "blocking_condition_left_out";
  }
  for (const { text, condition_ids } of answer.sentences) {
    const conditions = condition_ids.map((id) => byId.get(id)!);
    if (FORBIDDEN.test(text)) return "forbidden_claim";
    if (/\breject\w*/i.test(text)) {
      const ownRejection = conditions.some((condition) => condition.meaning === MEANINGS.rejected_document);
      if (!ownRejection || AUTHORITY.test(text)) return "forbidden_claim";
    }
    // Dates and numbers must come from the conditions this sentence cites.
    let rest = text;
    for (const { due_on: due } of conditions) if (due) rest = rest.replaceAll(due, "");
    if (MONTHS.test(rest)) return "unsupported_date";
    const allowed = new Set([
      ...conditions.flatMap(({ days_since_it_began: days }) => (days === null ? [] : [days])),
      conditions.length,
    ]);
    const numbers = [
      ...(rest.match(/\d+/g) ?? []).map(Number),
      ...NUMBER_WORDS.flatMap((word, index) => (new RegExp(`\\b${word}\\b`, "i").test(rest) ? [index + 2] : [])),
    ];
    if (numbers.some((number) => !allowed.has(number))) return "unsupported_number";
  }
  return null;
}

export type Completion = { text: string; inputTokens: number; outputTokens: number };
export type ExplanationModel = {
  provider: string;
  model: string;
  /** Returns the raw JSON text of one answer, with what it used. */
  complete(system: string, input: string, signal: AbortSignal): Promise<Completion>;
};

export type Explanation = {
  text: string;
  source: "rules" | "ai";
  /** Why the AI version was not used, for the execution history. */
  fallbackReason: string | null;
  /** Set when the model was called, whether or not its answer was used. Tokens are unknown after a failed call. */
  run: { durationMs: number; inputTokens: number | null; outputTokens: number | null } | null;
};

const TIMEOUT_MS = 10_000;

/** Always returns something that can be shown. It never throws because of the model. */
export async function explainWithModel(
  assessment: Assessment,
  today: string,
  model: ExplanationModel | null,
  timeoutMs = TIMEOUT_MS,
): Promise<Explanation> {
  let run: Explanation["run"] = null;
  const fallback = (fallbackReason: string | null): Explanation => ({
    text: explain(assessment),
    source: "rules",
    fallbackReason,
    run,
  });
  if (assessment.conditions.length === 0) return fallback(null);
  if (!model) return fallback("not_configured");

  const facts = explanationFacts(assessment, today);
  const signal = AbortSignal.timeout(timeoutMs);
  const startedAt = performance.now();
  let completion: Completion;
  try {
    completion = await Promise.race([
      model.complete(SYSTEM_INSTRUCTION, JSON.stringify(facts), signal),
      new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true })),
    ]);
    const { inputTokens, outputTokens } = completion;
    run = { durationMs: performance.now() - startedAt, inputTokens, outputTokens };
  } catch {
    run = { durationMs: performance.now() - startedAt, inputTokens: null, outputTokens: null };
    return fallback(signal.aborted ? "timeout" : "unavailable");
  }
  let parsed;
  try {
    parsed = explanationSchema.safeParse(JSON.parse(completion.text));
  } catch {
    return fallback("invalid_output");
  }
  if (!parsed.success) return fallback("invalid_output");
  const problem = findProblem(parsed.data, facts);
  if (problem) return fallback(problem);
  return { text: parsed.data.sentences.map((sentence) => sentence.text).join(" "), source: "ai", fallbackReason: null, run };
}
