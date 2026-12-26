import { z } from "zod";
import type { Fact } from "./facts";
import { MAX_SENTENCES } from "./prompt";

export const summarySchema = z.object({
  sentences: z
    .array(z.object({ text: z.string().trim().min(1).max(300), facts: z.array(z.string()).min(1).max(12) }))
    .min(1)
    .max(MAX_SENTENCES),
});
export type Summary = z.infer<typeof summarySchema>;

const PLACEHOLDER = /\[[A-Z]+_\d+\]/g;
const DATE = /\b\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)[a-z]* \d{4}\b/g;
const MARKUP = /https?:|www\.|[<>*`#|@[\]{}]/;

/** Subjects the copilot has no say in. A stage name that contains one is removed before this is applied. */
const OUT_OF_BOUNDS =
  /\b(?:approv\w*|eligib\w*|entitle\w*|guarante\w*|promis\w*|subsid\w*|sanction\w*|refund\w*|pay|paid|payments?|credited|money|rupees?|inr|rs|governments?|ministry|mnre|gerc|guvnl|discoms?|official\w*|will|shall|likely|probably|expected|because)\b|₹/i;

/** Words that change the meaning of a sentence, so a cited fact must contain them too. */
const STATE_WORDS =
  /\b(?:verified|unverified|missing|rejected|overdue|blocked|completed?|closed|withdrawn|hold|assigned|unassigned|waiting|review|uploaded|replacement|resend|send|sent|again|problems?|customer must|customer needs|today|yesterday|tomorrow|soon|urgent\w*|delayed|stuck|all|every|only)\b/gi;
const NEGATIVE = /\b(?:no|not|none|never|without|nobody|cannot|only|missing|rejected|0)\b/i;

const NUMBER_WORDS: Record<string, string> = {
  zero: "0", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
};

const quotedNames = (text: string) => [...text.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
const containsWord = (text: string, word: string) => new RegExp(`\\b${word}\\b`, "i").test(text);

/** Says why a sentence cannot be shown, or null when it holds up against the facts it names. */
export function findProblem(sentence: Summary["sentences"][number], facts: ReadonlyMap<string, Fact>): string | null {
  const cited = sentence.facts.map((id) => facts.get(id));
  if (cited.some((fact) => !fact)) return "unknown_fact";
  const sources = cited.map((fact) => fact!.text);
  const source = sources.join("\n");
  let rest = sentence.text;

  for (const token of rest.match(PLACEHOLDER) ?? []) if (!source.includes(token)) return "unknown_name";
  rest = rest.replace(PLACEHOLDER, " ");

  // Names from our own lists may contain any word, so they are taken out before the word checks.
  for (const name of sources.flatMap(quotedNames).sort((a, b) => b.length - a.length)) {
    rest = rest.replaceAll(`"${name}"`, " ");
  }
  if (rest.includes('"')) return "unknown_name";
  if (MARKUP.test(rest)) return "markup";

  for (const date of rest.match(DATE) ?? []) if (!source.includes(date)) return "unknown_date";
  rest = rest.replace(DATE, " ");
  rest = rest.replace(/\b[a-z]+\b/gi, (word) => NUMBER_WORDS[word.toLowerCase()] ?? word);
  const plainSource = source.replace(PLACEHOLDER, " ").replace(DATE, " ");
  const numbers = new Set(plainSource.match(/\d+(?:\.\d+)?/g));
  for (const number of rest.match(/\d+(?:\.\d+)?/g) ?? []) if (!numbers.has(number)) return "unknown_number";

  if (OUT_OF_BOUNDS.test(rest)) return "out_of_bounds";
  for (const word of rest.match(STATE_WORDS) ?? []) if (!containsWord(source, word)) return "unsupported_state";
  if (NEGATIVE.test(rest) && !NEGATIVE.test(source)) return "changed_meaning";
  if (cited.every((fact) => fact!.group === "missing") && !NEGATIVE.test(rest)) return "changed_meaning";

  // A capital letter inside a sentence is a name, and every name must come from a cited fact.
  const inner = rest.trim().replace(/(^|[.!?:]\s+)\W*[A-Z]/g, "$1");
  for (const word of inner.match(/\b[A-Z][A-Za-z]+\b/g) ?? []) if (!containsWord(source, word)) return "unknown_name";
  return null;
}

export type SummaryCheck =
  | { ok: true; sentences: Summary["sentences"] }
  | { ok: false; reason: "invalid" }
  | { ok: false; reason: "failed"; sentences: (Summary["sentences"][number] & { problem: string | null })[] };

/** All or nothing: a reply with one bad sentence is not trusted for the others. */
export function checkSummary(reply: unknown, facts: readonly Fact[]): SummaryCheck {
  const parsed = summarySchema.safeParse(reply);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const byId = new Map(facts.map((fact) => [fact.id, fact]));
  const sentences = parsed.data.sentences.map((sentence) => ({ ...sentence, problem: findProblem(sentence, byId) }));
  return sentences.some((sentence) => sentence.problem)
    ? { ok: false, reason: "failed", sentences }
    : { ok: true, sentences: parsed.data.sentences };
}
