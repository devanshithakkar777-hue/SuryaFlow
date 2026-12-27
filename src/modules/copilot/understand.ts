import { z } from "zod";
import { INTENT_NAMES, type Intent } from "./intents";
import { UNDERSTAND_INSTRUCTION, UNDERSTAND_SCHEMA } from "./prompt";
import type { AskModel } from "./model";

export type Understood = {
  intent: Intent | "unsupported";
  /** The name of a customer or colleague copied from the question. Empty when the question names nobody. */
  subject: string;
  /** The number in a reference such as SF-0012. */
  referenceNo: number | null;
  /** Asked about the person's own work. */
  mine: boolean;
  /** The question points at the open case, as in "for this case". */
  thisCase: boolean;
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
  ["overdue_applications", new RegExp(`^(?:which|what) ${CASE}s are (?:overdue|late|past (?:a|the|their|our) (?:limit|deadline|target))$`)],
  ["stalled_applications", new RegExp(`^(?:which|what) ${CASE}s (?:are stalled|are not moving|have stalled|have stopped moving|have made no progress)$`)],
  ["team_work", /^how is (?:the )?work shared (?:across|in) the team$/],
  ["team_work", new RegExp("^what is (?<subject>.+) working on$")],
  ["upcoming_visits", new RegExp(`^(?:which|what) (?:site |field )?visits are (?:coming up|planned|scheduled)${ABOUT}$`)],
  ["customer_draft", new RegExp(`^draft (?:a|an) (?:customer )?(?:update|message)(?: for the customer)?(?: based on this application)?${ABOUT}$`)],
];

const POINTS_AT_OPEN_CASE = new RegExp(`^(?:me|us|this|it|this customer|${THIS_CASE})$`);

const POINTS_AT_TEAM = /^(?:the |our |my )?(?:(?:whole |entire )?(?:team|office|staff)|field team|technicians|everyone|everybody|anyone)$/;
/** Points at the open case, or at nobody in particular, so there is no name to look up. */
const namesNobody = (subject: string) => POINTS_AT_OPEN_CASE.test(subject) || POINTS_AT_TEAM.test(subject);

const FIRST_PERSON =
  /\b(?:my|mine|(?:assigned to|given to|for|on) me|(?:am|have|had|did|do|should|must|can) i|i(?:'m|'ve| am| have| need| missed| owe| must| should))\b/;
const WHOLE_TEAM = /\b(?:team|everyone|everybody|whole office|all staff)\b/;
const ASKS_TO_SEE = /\b(?:can|may|could) i (?:see|get|have)\b|\b(?:show|give|tell|list) (?:it )?(?:for )?me\b/g;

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
function readDirectly(question: string): Pick<Understood, "referenceNo" | "mine" | "thisCase"> {
  const reference = REFERENCE.exec(question);
  const text = normalise(question).replace(ASKS_TO_SEE, "");
  return {
    referenceNo: reference ? Number(reference[1]) : null,
    mine: FIRST_PERSON.test(text) && !WHOLE_TEAM.test(text),
    thisCase: new RegExp(`\\bthis (?:one|customer|${CASE})\\b`).test(text),
  };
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
    return { intent, subject: namesNobody(subject) ? "" : subject, ...readDirectly(question) };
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
  const nobody = namesNobody(subject.toLowerCase()) || REFERENCE.test(subject);
  return { intent: answer.data.intent, subject: nobody ? "" : subject, ...readDirectly(question) };
}
