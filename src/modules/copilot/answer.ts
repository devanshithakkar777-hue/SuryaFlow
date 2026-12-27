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
  TASK_LIMIT,
  workspaceAttention,
  workspaceTasks,
  type Fact,
  type FactBook,
} from "./facts";
import { definitionOf, suggestedIntents, type Intent } from "./intents";
import { NO_SUMMARY, type AskModel, type ModelFailure, type TextModel } from "./model";
import { WORDING_INSTRUCTION, WORDING_SCHEMA } from "./prompt";
import * as records from "./retrieval";
import type { CopilotRequest } from "./schemas";
import { matchPhrase, understandWithModel, type Understood } from "./understand";

const UNDERSTAND_TIMEOUT_MS = 6_000;
const WORDING_TIMEOUT_MS = 10_000;
/** Fewer facts than this are as quick to read as a summary of them. */
const MIN_FACTS_FOR_SUMMARY = 3;

type Suggestion = { intent: Intent; question: string };
type Choice = { intent: Intent; subjectId: string; label: string };

export type CopilotAnswer =
  | {
      status: "answered";
      intent: Intent;
      question: string;
      /** The case or customer the answer is about. Null for the whole workspace. */
      subject: { label: string; href: string } | null;
      summary: string | null;
      /** Why there is no summary, when one was attempted. */
      note: string | null;
      facts: Fact[];
    }
  | {
      /** A template filled with recorded facts. No model is involved, and a person reviews it at href. */
      status: "draft";
      subject: { label: string; href: string };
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

type ModelContext = { model: TextModel; applicationId?: string | null; onModelCall?: (call: ModelCall) => void };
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
  { model, applicationId = null, onModelCall }: ModelContext,
  purpose: ModelCall["purpose"],
  timeoutMs: number,
  step: (ask: AskModel) => Promise<Attempt<T>>,
): Promise<Attempt<T>> {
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
    return { ok: true, value: { intent: request.intent, subject: "", referenceNo: null, mine: known?.mine ?? false } };
  }
  return known ? { ok: true, value: known } : understandQuestion(context, (ask) => understandWithModel(ask, request.question));
}

type Found = { id: string } | { answer: CopilotAnswer } | null;

const NOT_FOUND: CopilotAnswer = { status: "not_found", message: "No matching case found. Check the name or reference." };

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
    return { answer: { status: "choose", message: "More than one case matches. Which one do you mean?", choices } };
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

type Retrieved = { book: FactBook; subject: { label: string; href: string } | null; applicationId?: string };

const caseSubject = (record: records.CaseRecord) => ({
  label: `${formatReference(record.reference_no)}, ${record.customers.full_name}`,
  href: `/applications/${record.id}`,
});

async function retrieve(
  context: Context,
  request: CopilotRequest,
  asked: Understood & { intent: Intent },
): Promise<Retrieved | { answer: CopilotAnswer } | null> {
  const { client, member } = context;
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
  // "My tasks" means everywhere, even when a case happens to be open.
  const everywhere =
    needs === "all" || (asked.mine && !asked.subject && asked.referenceNo === null && !request.subjectId);
  const found = everywhere ? null : await findCase(context, request, asked);
  if (found && "answer" in found) return found;
  if (!found) {
    if (needs !== "all" && needs !== "case_or_all") return null;
    if (asked.intent === "needs_attention" || asked.intent === "next_actions") {
      const page = await records.loadAttention(client, CASE_LIMIT);
      const wanted = asked.intent === "next_actions" ? "actions" : "reasons";
      return { book: workspaceAttention(page, today, wanted), subject: null };
    }
    const page = await records.loadTasks(client, {
      overdueBefore: overdueOnly ? today : undefined,
      assigneeId: asked.mine ? member.id : undefined,
      limit: TASK_LIMIT,
    });
    return { book: workspaceTasks(page, today, { overdueOnly, mine: asked.mine }), subject: null };
  }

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
  const declined: CopilotAnswer = { status: "unsupported", message: "I can only help with these questions.", suggestions };
  if (suggestions.length === 0) return declined;

  const understood = await understand(context, request);
  if (!understood.ok) {
    const message = "I could not tell which question this is. Choose one of these, or try the wording shown.";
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

  const { book, subject, applicationId } = retrieved;
  const wording = book.facts.length >= MIN_FACTS_FOR_SUMMARY ? await wordSummary({ ...context, applicationId }, intent, book.facts) : null;
  return {
    status: "answered",
    intent,
    question: definition.question,
    subject,
    summary: wording?.ok ? book.reveal(wording.value) : null,
    note: wording && !wording.ok ? NO_SUMMARY[wording.failure] : null,
    facts: book.facts.map((fact) => ({ ...fact, text: book.reveal(fact.text) })),
  };
}
