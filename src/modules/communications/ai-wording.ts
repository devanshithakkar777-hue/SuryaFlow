import { findProblem, summarySchema } from "@/modules/copilot/check-summary";
import { FactBook, type Fact } from "@/modules/copilot/facts";
import type { ModelFailure, TextModel } from "@/modules/copilot/model";
import { ExtractionError } from "@/modules/document-intelligence/model";
import { classify } from "@/modules/document-intelligence/pipeline";
import { isLiveStatus } from "@/modules/applications/labels";
import type { MessageFacts } from "./facts";
import type { MessageCategory } from "./labels";
import { checkMessage } from "./message-check";
import { ESCALATION, longDate, PHRASES, whyUnavailable } from "./templates";

/** Recorded with every call. Change it whenever the text, facts or schema below change. */
export const WORDING_PROMPT_VERSION = "message-2026-12-27.1";
const TIMEOUT_MS = 12_000;
/** With fewer facts there is nothing to word: the message is what staff type themselves. */
const MIN_FACTS = 2;

const say = PHRASES.en;

/** "This step" in the template follows the step's name. Here it has to stand alone. */
const NEXT_STEP_BY: typeof say.nextBy = {
  installer: "Our team does the next step.",
  customer: "The next step needs you, and we will help you with it.",
  discom: "The electricity company does the next step, so we cannot promise a date.",
  government: "The government does the next step, so we cannot promise a date.",
};

type Plan = {
  /** Fixed sentences around the part that AI words. AI never sees or changes them. */
  before: string[];
  after: string[];
  book: FactBook;
};

/**
 * Splits a message into recorded facts, which AI may word, and fixed text, which it may not: the
 * greeting, the apology, anything about dates, promises, passwords or other parties, the parts staff
 * fill in and the office number. The customer's name, the reference and the phone number are never
 * given to the model. Null when the message has too few facts.
 */
export function planWording(category: MessageCategory, facts: MessageFacts): Plan | null {
  const { application } = facts;
  if (!application || whyUnavailable(category, facts)) return null;
  const isLive = isLiveStatus(application.status);
  const book = new FactBook();
  const add = (text: string) => book.add("confirmed", text, "application", "");
  const dated = (text: string, on: string | null) => `${text}${on ? `, dated ${longDate(on, "en")}` : ""}.`;
  add(`This message is about your rooftop solar application ${book.hide("CASE", application.reference)} with us.`);

  const progress = () => {
    add(dated(`Your application is recorded as "${application.stage.label}"`, application.stage.reachedOn));
    if (application.status === "on_hold") add("Your application is on hold at the moment.");
    else if (application.next) add(`The next step on our record is "${application.next.label}".`);
  };
  const missing = () => {
    for (const name of application.documentsMissing) add(`We still need this document from you: "${name}".`);
  };
  const replace = () => {
    for (const name of application.documentsToReplace) {
      add(`We could not accept the copy we have of this document, so please send it again: "${name}".`);
    }
  };
  const nextBy =
    application.status === "open" && application.next ? [NEXT_STEP_BY[application.next.actor]] : [];

  const before: string[] = [];
  const after: string[] = [];
  switch (category) {
    case "document_request":
      missing();
      after.push(say.howToSend, say.noOtp);
      break;
    case "document_replacement":
      replace();
      after.push(say.whatWasWrong, say.howToSend, say.noOtp);
      break;
    case "installation_follow_up":
      add(dated("Our team has recorded the installation at your home as done", application.installed?.on ?? null));
      after.push(say.tellUsProblems, ...(application.next ? [say.laterSteps] : []));
      break;
    case "delay_acknowledgement":
      before.push(say.sorry);
      progress();
      after.push(say.ownRecord, ...nextBy, say.willUpdate);
      break;
    case "escalation":
      progress();
      after.push(say.ownRecord, ESCALATION.passedTo, ESCALATION.scope);
      break;
    case "progress_update":
      if (!isLive) return null;
      progress();
      for (const name of application.documentsInReview) add(`Our team is checking this document from you: "${name}".`);
      missing();
      replace();
      after.push(say.ownRecord, ...nextBy, say.willUpdate);
      break;
    default:
      return null;
  }
  if (book.facts.length < MIN_FACTS) return null;
  return {
    before: [say.greeting(facts.customerFirstName), ...before],
    after: [...after, ...(facts.contactPhone ? [say.callUs(facts.contactPhone)] : []), facts.installerName],
    book,
  };
}

const INSTRUCTION = `You word part of a message from a rooftop solar installer to a customer, using only the numbered facts in the input.

Rules:
1. Write one to four short, polite, plain sentences to the customer. Say "you" for the customer and "we" for the installer.
2. Use every fact. For each sentence, return the ids of every fact it uses in facts.
3. Words in square brackets, such as [CASE_1], stand for something you cannot see. Copy them exactly, with the brackets.
4. Copy names in double quotes with their quotes, and dates and numbers exactly as written.
5. State only what the facts say. Do not explain why something happened, say what will happen or give a time.
6. Say nothing about eligibility, approval, subsidy, payment or any authority, unless it is part of a name in double quotes.
7. Do not greet, thank, apologise or sign. Other parts of the message do that. Use no links, lists or formatting.`;

const SCHEMA = {
  type: "object",
  properties: {
    sentences: {
      type: "array",
      items: {
        type: "object",
        properties: { text: { type: "string" }, facts: { type: "array", items: { type: "string" } } },
        required: ["text", "facts"],
      },
    },
  },
  required: ["sentences"],
};

/** Words that would tell a customer more than the facts do. Each must be in a fact the sentence names. */
const CLAIMS =
  /\b(?:confirm\w*|accept\w*|clear\w*|success\w*|submit\w*|receiv\w*|check\w*|pass\w*|fail\w*|cancel\w*|install\w*|ready|done|finish\w*|start\w*|begin\w*|late|delay\w*|days?|weeks?|months?|hours?|shortly|immediate\w*|quick\w*|early|next|last|final\w*|must|should|need\w*|problem\w*|wrong|mistake\w*|fault\w*|free|offer\w*|sorry|thank\w*|happy|glad|please)\b/gi;
const QUOTED = /"([^"]+)"/g;
const MUST_KEEP = /"[^"]+"|\[[A-Z]+_\d+\]|\b\d{1,2} [A-Z][a-z]+ \d{4}\b/g;

/** Says why the wording cannot be used, or null when every sentence holds up and no fact is lost. */
export function findWordingProblem(reply: unknown, facts: readonly Fact[]): string | null {
  const parsed = summarySchema.safeParse(reply);
  if (!parsed.success) return "invalid";
  const { sentences } = parsed.data;
  const byId = new Map(facts.map((fact) => [fact.id, fact]));
  for (const sentence of sentences) {
    const problem = findProblem(sentence, byId);
    if (problem) return problem;
    const source = sentence.facts.map((id) => byId.get(id)!.text.replace(QUOTED, " ").toLowerCase()).join("\n");
    for (const word of sentence.text.replace(QUOTED, " ").match(CLAIMS) ?? []) {
      if (!new RegExp(`\\b${word.toLowerCase()}\\b`).test(source)) return "unsupported_claim";
    }
  }
  const text = sentences.map((sentence) => sentence.text).join(" ");
  for (const fact of facts) {
    if (!sentences.some((sentence) => sentence.facts.includes(fact.id))) return "missing_fact";
    for (const token of fact.text.match(MUST_KEEP) ?? []) if (!text.includes(token)) return "missing_fact";
  }
  return checkMessage(text.replace(/\[[A-Z]+_\d+\]/g, " "), null).length > 0 ? "unsafe_wording" : null;
}

export type WordingResult = {
  /** The whole message, or null when the template should be used as it is. */
  text: string | null;
  failure: ModelFailure | null;
  /** Which rule refused the wording. For tests and evaluation, never for staff. */
  problem: string | null;
  durationMs: number;
  inputTokens: number;
  outputTokens: number;
};

/** One attempt with one time limit. Anything that goes wrong leaves staff with the template. */
export async function wordMessage(model: TextModel, plan: Plan): Promise<WordingResult> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const startedAt = performance.now();
  const result: WordingResult = { text: null, failure: null, problem: null, durationMs: 0, inputTokens: 0, outputTokens: 0 };
  try {
    const input = JSON.stringify({ facts: plan.book.facts.map(({ id, text }) => ({ id, text })) });
    const reply = await model.complete({ instruction: INSTRUCTION, input, schema: SCHEMA }, signal);
    result.inputTokens = reply.inputTokens;
    result.outputTokens = reply.outputTokens;
    let answer: unknown;
    try {
      answer = JSON.parse(reply.text);
    } catch (cause) {
      throw new ExtractionError("invalid_output", { cause });
    }
    result.problem = findWordingProblem(answer, plan.book.facts);
    if (result.problem) result.failure = result.problem === "invalid" ? "invalid_output" : "failed_check";
    else {
      const worded = summarySchema.parse(answer).sentences.map((sentence) => sentence.text).join(" ");
      result.text = [...plan.before, plan.book.reveal(worded), ...plan.after].join("\n\n");
    }
  } catch (error) {
    result.failure = classify(error, signal).code;
  }
  result.durationMs = Math.round(performance.now() - startedAt);
  return result;
}
