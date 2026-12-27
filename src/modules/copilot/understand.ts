import { z } from "zod";
import { INTENT_NAMES, type Intent } from "./intents";
import { UNDERSTAND_INSTRUCTION, UNDERSTAND_SCHEMA } from "./prompt";
import type { AskModel } from "./model";

export type Understood = {
  intent: Intent | "unsupported";
  /** A customer name copied from the question. Empty when the question names nobody. */
  subject: string;
  /** The number in a reference such as SF-0012. */
  referenceNo: number | null;
  /** Asked about the person's own work. */
  mine: boolean;
};

const REFERENCE = /\bSF[-\s]?0*(\d{1,9})\b/i;
const CASE = "(?:application|case|file|installation|job)";
const THIS_CASE = `(?:(?:this|the) )?${CASE}`;
const ABOUT = "(?: (?:for|of|on|about|in) (?<subject>.+))?";

// Whole-question patterns only. Anything looser goes to the model instead of being guessed here.
const PHRASES: [Intent, RegExp][] = [
  ["customer_summary", new RegExp("^(?:summari[sz]e|give me a summary of|overview of) (?:(?:this|the) )?customer(?:'s applications)?(?: (?<subject>.+))?$")],
  ["application_summary", new RegExp(`^(?:summari[sz]e|give me a summary of|overview of) (?:${THIS_CASE}|(?:this|the) customer'?s application)${ABOUT}$`)],
  ["missing_documents", new RegExp(`^(?:which|what) documents (?:are|is) (?:still )?(?:missing|pending|needed)${ABOUT}$`)],
  ["missing_documents", new RegExp(`^missing documents${ABOUT}$`)],
  ["overdue_tasks", new RegExp(`^(?:show |list )?(?:(?:which|what) (?:of )?)?(?:my |our |the )?(?:assigned )?(?:tasks are overdue|overdue tasks)${ABOUT}$`)],
  ["open_tasks", new RegExp(`^(?:what (?:work|tasks) (?:is|are) (?:still )?(?:open|outstanding|pending)|(?:show |list )?(?:my |our |the )?open tasks|summari[sz]e the outstanding work)${ABOUT}$`)],
  ["needs_attention", /^(?:which|what) (?:applications|cases) need (?:my |our )?attention(?: today| now)?$/],
  ["case_blockers", new RegExp(`^why is ${THIS_CASE} (?:blocked|stuck|delayed)${ABOUT}$`)],
  ["case_blockers", new RegExp("^why is (?<subject>.+?)(?:'s application|'s case|'s file)? (?:blocked|stuck|delayed)$")],
  ["next_actions", new RegExp(`^what should (?:we|i|the coordinator) (?:do|review) next${ABOUT}$`)],
  ["customer_draft", new RegExp(`^draft (?:a|an) (?:customer )?(?:update|message)(?: for the customer)?(?: based on this application)?${ABOUT}$`)],
];

const POINTS_AT_OPEN_CASE = new RegExp(`^(?:me|us|this|it|this customer|${THIS_CASE})$`);

function normalise(question: string): string {
  return question
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[?.!]+$/, "")
    .replace(/^please /, "");
}

const answerSchema = z.object({ intent: z.enum([...INTENT_NAMES, "unsupported"]), subject: z.string().max(160) });

/** The parts code can read for itself, whichever way the question is recognised. */
function readDirectly(question: string): Pick<Understood, "referenceNo" | "mine"> {
  const reference = REFERENCE.exec(question);
  return { referenceNo: reference ? Number(reference[1]) : null, mine: /\b(?:my|mine|assigned to me)\b/i.test(question) };
}

/** Recognises the supported questions in their usual wording, or returns null. No model is involved. */
export function matchPhrase(question: string): Understood | null {
  const text = normalise(question)
    .replace(REFERENCE, "this application")
    .replace(/\b(?:application|case|file|customer) this application\b/, "this application");
  for (const [intent, pattern] of PHRASES) {
    const match = pattern.exec(text);
    if (!match) continue;
    const subject = match.groups?.subject?.trim() ?? "";
    return { intent, subject: POINTS_AT_OPEN_CASE.test(subject) ? "" : subject, ...readDirectly(question) };
  }
  return null;
}

/** Asks the model which supported question this is. Null when its answer cannot be used. */
export async function understandWithModel(ask: AskModel, question: string): Promise<Understood | null> {
  const answer = answerSchema.safeParse(await ask(UNDERSTAND_INSTRUCTION, JSON.stringify({ question }), UNDERSTAND_SCHEMA));
  if (!answer.success) return null;
  const subject = answer.data.subject.trim();
  // The name must really be in the question. The model may copy it but not supply it.
  if (!question.toLowerCase().includes(subject.toLowerCase())) return null;
  const pointsAtOpenCase = POINTS_AT_OPEN_CASE.test(subject.toLowerCase()) || REFERENCE.test(subject);
  return { intent: answer.data.intent, subject: pointsAtOpenCase ? "" : subject, ...readDirectly(question) };
}
