import { formatReference, todayInIndia } from "@/lib/format";
import { ExtractionError } from "@/modules/document-intelligence/model";
import { classify } from "@/modules/document-intelligence/pipeline";
import type { Member } from "@/modules/identity/session";
import { checkSummary, type SummaryCheck } from "./check-summary";
import {
  applicationSummary,
  CASE_LIMIT,
  caseAttention,
  caseTasks,
  customerSummary,
  missingDocuments,
  overdueApplications,
  personTasks,
  stalledApplications,
  TASK_LIMIT,
  teamWork,
  upcomingVisits,
  workspaceAttention,
  workspaceTasks,
  FactBook,
  type Fact,
} from "./facts";
import { definitionOf, isAboutWork, suggestedIntents, type Intent } from "./intents";
import { NO_SUMMARY, type AiPause, type AskModel, type ModelFailure, type TextModel } from "./model";
import { WORDING_INSTRUCTION, WORDING_SCHEMA } from "./prompt";
import * as records from "./retrieval";
import type { CopilotRequest } from "./schemas";
import { matchPhrase, understandWithModel, type Understood } from "./understand";

const UNDERSTAND_TIMEOUT_MS = 6_000;
const WORDING_TIMEOUT_MS = 10_000;
/** Fewer facts than this are as quick to read as a summary of them. */
const MIN_FACTS_FOR_SUMMARY = 3;

/** What an answer is about. `applicationId` is set for a case, so more can be asked about the same one. */
type Subject = { label: string; href: string; applicationId?: string };
type Suggestion = { intent: Intent; question: string };
type Choice = { intent: Intent; subjectId: string; label: string };

export type CopilotAnswer =
  | {
      status: "answered";
      intent: Intent;
      question: string;
      /** The case or customer the answer is about. Null for the whole workspace. */
      subject: Subject | null;
      summary: string | null;
      /** Why there is no summary, when one was attempted. */
      note: string | null;
      facts: Fact[];
    }
  | {
      /** A template filled with recorded facts. No model is involved, and a person reviews it at href. */
      status: "draft";
      subject: Subject;
      text: string;
      warnings: string[];
      href: string;
    }
  | { status: "choose"; message: string; choices: Choice[] }
  | { status: "needs_subject" | "not_found"; message: string }
  | { status: "unsupported"; message: string; suggestions: Suggestion[] };

/** One model request, without the question or the answer. */
export type ModelCall = {
  purpose: "understand" | "wording";
  /** The case the facts came from. Null for a question about a customer or every case. */
  applicationId: string | null;
  provider: string;
  model: string;
  outcome: "ok" | ModelFailure;
  durationMs: number;
  inputTokens: number;
  outputTokens: number;
};

type ModelContext = {
  model: TextModel;
  /** Set when the AI must not be called. The answer is then made without it. */
  aiPause?: AiPause | null;
  applicationId?: string | null;
  onModelCall?: (call: ModelCall) => void;
};
type Context = ModelContext & {
  client: records.MemberClient;
  member: Pick<Member, "id" | "role">;
  /** The customer message template that fits the case, read with the same member's session. */
  loadDraft: (applicationId: string) => Promise<{ text: string; warnings: string[]; href: string } | null>;
  now?: Date;
};

type Attempt<T> = { ok: true; value: T } | { ok: false; failure: ModelFailure };

/** Runs one model step: one attempt, one time limit, and every failure turned into a code. */
async function attempt<T>(
  { model, aiPause, applicationId = null, onModelCall }: ModelContext,
  purpose: ModelCall["purpose"],
  timeoutMs: number,
  step: (ask: AskModel) => Promise<Attempt<T>>,
): Promise<Attempt<T>> {
  if (aiPause) return { ok: false, failure: aiPause };
  const signal = AbortSignal.timeout(timeoutMs);
  const startedAt = performance.now();
  const tokens = { inputTokens: 0, outputTokens: 0 };
  let result: Attempt<T>;
  try {
    result = await step(async (instruction, input, schema) => {
      const reply = await model.complete({ instruction, input, schema }, signal);
      tokens.inputTokens += reply.inputTokens;
      tokens.outputTokens += reply.outputTokens;
      try {
        return JSON.parse(reply.text);
      } catch (cause) {
        throw new ExtractionError("invalid_output", { cause });
      }
    });
  } catch (error) {
    result = { ok: false, failure: classify(error, signal).code };
  }
  onModelCall?.({
    purpose,
    applicationId,
    provider: model.provider,
    model: model.model,
    outcome: result.ok ? "ok" : result.failure,
    durationMs: Math.round(performance.now() - startedAt),
    ...tokens,
  });
  return result;
}

/** Asks the model to word the facts. It gets the kind of question, never the question itself. */
export function wordSummary(context: ModelContext, intent: Intent, facts: readonly Fact[], onCheck?: (check: SummaryCheck) => void) {
  const input = JSON.stringify({
    question: definitionOf(intent).question,
    facts: facts.map(({ id, group, text }) => ({ id, group, text })),
  });
  return attempt<string>(context, "wording", WORDING_TIMEOUT_MS, async (ask) => {
    const check = checkSummary(await ask(WORDING_INSTRUCTION, input, WORDING_SCHEMA), facts);
    onCheck?.(check);
    if (check.ok) return { ok: true, value: check.sentences.map((sentence) => sentence.text).join(" ") };
    return { ok: false, failure: check.reason === "invalid" ? "invalid_output" : "failed_check" };
  });
}

/** One attempt at recognising a question with the model. */
export function understandQuestion(context: ModelContext, read: (ask: AskModel) => Promise<Understood | null>) {
  return attempt<Understood>(context, "understand", UNDERSTAND_TIMEOUT_MS, async (ask) => {
    const value = await read(ask);
    return value ? { ok: true, value } : { ok: false, failure: "invalid_output" };
  });
}

async function understand(context: Context, request: CopilotRequest): Promise<Attempt<Understood>> {
  const known = matchPhrase(request.question);
  if (request.intent) {
    return { ok: true, value: { intent: request.intent, subject: "", referenceNo: null, mine: known?.mine ?? false, thisCase: false } };
  }
  return known ? { ok: true, value: known } : understandQuestion(context, (ask) => understandWithModel(ask, request.question));
}

type Found = { id: string } | { answer: CopilotAnswer } | null;

const NOT_FOUND: CopilotAnswer = { status: "not_found", message: "Nothing matches that name or reference. Check it and ask again." };

/** The case whose page the question was opened from, for the label next to the question. */
export async function openCase(client: records.MemberClient, applicationId: string) {
  const record = await records.findCaseById(client, applicationId);
  return record && { id: record.id, label: `${formatReference(record.reference_no)}, ${record.customers.full_name}` };
}

/** Decides which case is meant: one picked from a list, then one named in the question, then the open page. */
async function findCase({ client }: Pick<Context, "client">, request: CopilotRequest, asked: Understood): Promise<Found> {
  if (request.subjectId) return { id: request.subjectId };
  if (asked.referenceNo !== null) {
    const match = await records.findCaseByReference(client, asked.referenceNo);
    return match ? { id: match.id } : { answer: NOT_FOUND };
  }
  if (asked.subject) {
    const matches = await records.findCasesByCustomer(client, asked.subject);
    if (matches.length === 0) return { answer: NOT_FOUND };
    if (matches.length === 1) return { id: matches[0].id };
    const choices = matches.map((match) => ({
      intent: asked.intent as Intent,
      subjectId: match.id,
      label: `${formatReference(match.reference_no)}, ${match.customers.full_name}`,
    }));
    return { answer: { status: "choose", message: "More than one application matches. Which one do you mean?", choices } };
  }
  return request.applicationId ? { id: request.applicationId } : null;
}

async function findCustomer({ client }: Context, request: CopilotRequest, asked: Understood): Promise<Found> {
  if (request.subjectId) return { id: request.subjectId };
  if (asked.subject) {
    const matches = await records.findCustomers(client, asked.subject);
    if (matches.length === 0) return { answer: NOT_FOUND };
    if (matches.length === 1) return { id: matches[0].id };
    const choices = matches.map((match) => ({ intent: asked.intent as Intent, subjectId: match.id, label: match.full_name }));
    return { answer: { status: "choose", message: "More than one customer matches. Which one do you mean?", choices } };
  }
  const found = await findCase({ client }, request, asked);
  if (!found || "answer" in found) return found;
  const customerId = await records.customerOfCase(client, found.id);
  return customerId ? { id: customerId } : { answer: NOT_FOUND };
}

/** A name in a question about work can be a colleague or a customer. Null when the question names nobody. */
async function findPersonOrCase(
  { client, member }: Context,
  request: CopilotRequest,
  asked: Understood,
): Promise<{ person: records.PersonRecord } | { id: string } | { answer: CopilotAnswer } | null> {
  if (request.subjectId) {
    const person = await records.findPersonById(client, request.subjectId);
    return person ? { person } : { id: request.subjectId };
  }
  if (asked.subject) {
    const [people, cases] = await Promise.all([
      records.findPeople(client, asked.subject),
      records.findCasesByCustomer(client, asked.subject),
    ]);
    if (people.length + cases.length === 0) return { answer: NOT_FOUND };
    if (people.length + cases.length === 1) return people.length === 1 ? { person: people[0] } : { id: cases[0].id };
    const choices = [
      ...people.map((person) => ({ intent: asked.intent as Intent, subjectId: person.id, label: `${person.full_name}, colleague` })),
      ...cases.map((match) => ({
        intent: asked.intent as Intent,
        subjectId: match.id,
        label: `${formatReference(match.reference_no)}, ${match.customers.full_name}`,
      })),
    ];
    return { answer: { status: "choose", message: "More than one name matches. Which one do you mean?", choices } };
  }
  if (asked.referenceNo !== null) return findCase({ client }, request, asked);
  if (asked.mine && !asked.thisCase) {
    const person = await records.findPersonById(client, member.id);
    return person ? { person } : { answer: NOT_FOUND };
  }
  // Sharing work across the team is never about one case, so an open case does not narrow it.
  return asked.intent === "team_work" ? null : findCase({ client }, request, asked);
}

type Retrieved = { book: FactBook; subject: Subject | null; applicationId?: string; question?: string };

const caseSubject = (record: records.CaseRecord) => ({
  label: `${formatReference(record.reference_no)}, ${record.customers.full_name}`,
  href: `/applications/${record.id}`,
  applicationId: record.id,
});

/** An answer across every case the member can see. */
async function workspaceBook({ client }: Context, intent: Intent, today: string): Promise<FactBook> {
  switch (intent) {
    case "needs_attention":
      return workspaceAttention(await records.loadAttention(client, CASE_LIMIT), today, "reasons");
    case "next_actions":
      return workspaceAttention(await records.loadAttention(client, CASE_LIMIT), today, "actions");
    case "overdue_applications":
      return overdueApplications(
        await records.loadCasesWith(client, ["official_deadline", "internal_target", "overdue_task"]),
        today,
      );
    case "stalled_applications":
      return stalledApplications(await records.loadCasesWith(client, ["inactive"]), today);
    case "team_work":
      return teamWork(await records.loadTeamWork(client), today);
    case "upcoming_visits":
      return upcomingVisits(await records.loadVisits(client, {}, today, TASK_LIMIT), "for the whole team", "/tasks");
    default: {
      const overdueOnly = intent === "overdue_tasks";
      const page = await records.loadTasks(client, { overdueBefore: overdueOnly ? today : undefined, limit: TASK_LIMIT });
      return workspaceTasks(page, today, { overdueOnly, mine: false });
    }
  }
}

/** The work of one colleague, or of the person asking. */
async function personAnswer({ client, member }: Context, intent: Intent, person: records.PersonRecord, today: string): Promise<Retrieved> {
  const mine = person.id === member.id;
  const subject = { label: mine ? "Your work" : person.full_name, href: `/tasks?person=${person.id}` };
  if (intent === "upcoming_visits") {
    const book = new FactBook();
    const pages = await records.loadVisits(client, { assigneeId: person.id }, today, TASK_LIMIT);
    const whose = mine ? "for you" : `for ${book.hide("PERSON", person.full_name)}`;
    return { book: upcomingVisits(pages, whose, subject.href, book), subject };
  }
  const tasks = { assigneeId: person.id, limit: TASK_LIMIT };
  const overdue = await records.loadTasks(client, { ...tasks, overdueBefore: today });
  if (mine && intent !== "team_work") {
    const overdueOnly = intent === "overdue_tasks";
    const page = overdueOnly ? overdue : await records.loadTasks(client, tasks);
    return { book: workspaceTasks(page, today, { overdueOnly, mine }), subject };
  }
  return { book: personTasks(person, await records.loadTasks(client, tasks), overdue.total, today), subject, question: "What is this person working on?" };
}

async function retrieve(
  context: Context,
  request: CopilotRequest,
  asked: Understood & { intent: Intent },
): Promise<Retrieved | { answer: CopilotAnswer } | null> {
  const { client } = context;
  const today = todayInIndia(context.now);
  const overdueOnly = asked.intent === "overdue_tasks";

  if (asked.intent === "customer_summary") {
    const found = await findCustomer(context, request, asked);
    if (!found || "answer" in found) return found;
    const customer = await records.loadCustomer(client, found.id);
    if (!customer) return { answer: NOT_FOUND };
    const subject = { label: customer.full_name, href: `/customers/${customer.id}` };
    return { book: customerSummary(customer, today), subject };
  }

  const { needs } = definitionOf(asked.intent);
  const found = isAboutWork(asked.intent)
    ? await findPersonOrCase(context, request, asked)
    : needs === "all"
      ? null
      : await findCase(context, request, asked);
  if (found && "answer" in found) return found;
  if (!found && needs === "case") return null;
  if (!found) return { book: await workspaceBook(context, asked.intent, today), subject: null };
  if ("person" in found) return personAnswer(context, asked.intent, found.person, today);

  const record = await records.loadCase(client, found.id);
  if (!record) return { answer: NOT_FOUND };
  if (asked.intent === "customer_draft") {
    const draft = await context.loadDraft(found.id);
    return { answer: draft ? { status: "draft", subject: caseSubject(record), ...draft } : NOT_FOUND };
  }
  const bookFor = async () => {
    switch (asked.intent) {
      case "application_summary":
        return applicationSummary(record, today);
      case "missing_documents":
        return missingDocuments(record);
      case "upcoming_visits": {
        const book = new FactBook();
        const pages = await records.loadVisits(client, { applicationId: record.id }, today, TASK_LIMIT);
        const whose = `for ${book.hide("CUSTOMER", record.customers.full_name)} on ${book.hide("CASE", formatReference(record.reference_no))}`;
        return upcomingVisits(pages, whose, `/applications/${record.id}#tasks`, book);
      }
      case "case_blockers":
      case "next_actions": {
        const attention = await records.loadCaseAttention(client, record.id);
        return caseAttention(record, attention, today, asked.intent === "next_actions" ? "actions" : "reasons");
      }
      default:
        return caseTasks(record, today, overdueOnly);
    }
  };
  return { book: await bookFor(), subject: caseSubject(record), applicationId: record.id };
}

/**
 * Answers one question from the member's own records. Read-only. The caller must have checked that
 * the member is signed in and active; the role is checked here for the question that was asked.
 * Throws only when the records themselves cannot be read.
 */
export async function answerQuestion(context: Context, request: CopilotRequest): Promise<CopilotAnswer> {
  const suggestions = suggestedIntents(context.member.role);
  const declined: CopilotAnswer = { status: "unsupported", message: "I can only help with the questions listed on this page.", suggestions };
  if (suggestions.length === 0) return declined;

  const understood = await understand(context, request);
  if (!understood.ok) {
    const message = context.aiPause
      ? `${NO_SUMMARY[context.aiPause]} Without it I only recognise the wording in the list. Choose a question there.`
      : "I could not tell which question this is. Choose one from the list, or use its wording.";
    return { status: "unsupported", message, suggestions };
  }
  const { intent } = understood.value;
  if (intent === "unsupported") return declined;
  const definition = definitionOf(intent);
  if (!definition.roles.includes(context.member.role)) return declined;

  const retrieved = await retrieve(context, request, { ...understood.value, intent });
  if (!retrieved) {
    const wanted = definition.needs === "customer" ? "customer" : "application";
    return { status: "needs_subject", message: `Which ${wanted}? Add a customer name or a reference such as SF-0001.` };
  }
  if ("answer" in retrieved) return retrieved.answer;

  const { book, subject, applicationId, question = definition.question } = retrieved;
  const wording = book.facts.length >= MIN_FACTS_FOR_SUMMARY ? await wordSummary({ ...context, applicationId }, intent, book.facts) : null;
  return {
    status: "answered",
    intent,
    question,
    subject,
    summary: wording?.ok ? book.reveal(wording.value) : null,
    note: wording && !wording.ok ? NO_SUMMARY[wording.failure] : null,
    facts: book.facts.map((fact) => ({ ...fact, text: book.reveal(fact.text) })),
  };
}
