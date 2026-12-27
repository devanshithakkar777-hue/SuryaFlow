import { formatDate, formatReference } from "@/lib/format";
import { isLiveStatus, STATUS_LABELS } from "@/modules/applications/labels";
import { documentChecklist } from "@/modules/applications/progress";
import { isUnfinished, TASK_STATUS_LABELS } from "@/modules/tasks/labels";
import { assessCase, STATE_LABELS, type Condition, type ConditionCode } from "@/modules/monitoring/rules";
import type { AttentionPage, AttentionRecord, CaseRecord, CustomerRecord, TaskPage, TaskRecord } from "./retrieval";

export type FactGroup = "confirmed" | "next" | "missing";
export type RecordKind = "application" | "customer" | "task" | "document" | "stage";

export type Fact = {
  id: string;
  group: FactGroup;
  /** Anything a person typed is a placeholder such as [TASK_1]. Names from our own lists are in double quotes. */
  text: string;
  source: { kind: RecordKind; href: string };
};

type NameKind = "CASE" | "CUSTOMER" | "PERSON" | "TASK" | "NOTE";

const PLACEHOLDER = /\[[A-Z]+_\d+\]/g;

/** Facts in the order they are shown, and the typed text that was kept out of them. */
export class FactBook {
  readonly facts: Fact[] = [];
  private readonly names = new Map<string, string>();
  private readonly tokens = new Map<string, string>();

  add(group: FactGroup, text: string, kind: RecordKind, href: string): void {
    this.facts.push({ id: `F${this.facts.length + 1}`, group, text, source: { kind, href } });
  }

  /** The placeholder for one typed value. The same value gets the same placeholder. */
  hide(kind: NameKind, value: string): string {
    const key = `${kind}:${value}`;
    let token = this.tokens.get(key);
    if (!token) {
      const count = [...this.tokens.keys()].filter((existing) => existing.startsWith(`${kind}:`)).length;
      token = `[${kind}_${count + 1}]`;
      this.tokens.set(key, token);
      this.names.set(token, value);
    }
    return token;
  }

  /** Puts the real text back. One pass, so typed text that looks like a placeholder stays as typed. */
  reveal(text: string): string {
    return text.replace(PLACEHOLDER, (token) => this.names.get(token) ?? token);
  }
}

const applicationHref = (id: string) => `/applications/${id}`;
const customerHref = (id: string) => `/customers/${id}`;
const lower = (label: string) => label.toLowerCase();
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

/** Longest list of tasks written out. The count before it always covers all of them. */
export const TASK_LIMIT = 10;

export const isOverdue = (task: Pick<TaskRecord, "status" | "due_on">, today: string) =>
  isUnfinished(task.status) && task.due_on !== null && task.due_on < today;

function addTask(book: FactBook, task: TaskRecord, today: string, applicationId: string, caseText = ""): void {
  const due = !task.due_on
    ? "has no due date"
    : task.due_on < today
      ? `is overdue. It was due on ${formatDate(task.due_on)}, ${days(daysBetween(task.due_on, today))} ago`
      : `is due on ${formatDate(task.due_on)}`;
  const assigned = task.assignee ? `Assigned to ${book.hide("PERSON", task.assignee.full_name)}` : "Not assigned to anyone";
  const note = task.status === "blocked" && task.progress_note ? ` Note: ${book.hide("NOTE", task.progress_note)}.` : "";
  book.add(
    "confirmed",
    `Task “${book.hide("TASK", task.title)}”${caseText} ${due}. Task status: "${TASK_STATUS_LABELS[task.status]}". ${assigned}.${note}`,
    "task",
    `${applicationHref(applicationId)}#tasks`,
  );
}

function addTaskGaps(book: FactBook, tasks: TaskRecord[], href: string): void {
  const undated = tasks.filter((task) => !task.due_on).length;
  const unassigned = tasks.filter((task) => !task.assignee).length;
  if (undated > 0) book.add("missing", `Unfinished tasks with no due date: ${undated}. They cannot show as overdue.`, "task", href);
  if (unassigned > 0) book.add("missing", `Unfinished tasks not assigned to anyone: ${unassigned}.`, "task", href);
}

function addCaseHeading(book: FactBook, record: CaseRecord): void {
  const reference = book.hide("CASE", formatReference(record.reference_no));
  const customer = book.hide("CUSTOMER", record.customers.full_name);
  const reason = record.status_reason && record.status !== "open" ? ` Reason: ${book.hide("NOTE", record.status_reason)}.` : "";
  book.add(
    "confirmed",
    `Application ${reference} for ${customer} is recorded as "${lower(STATUS_LABELS[record.status])}".${reason}`,
    "application",
    applicationHref(record.id),
  );
}

function addDocuments(book: FactBook, record: CaseRecord): void {
  const href = `${applicationHref(record.id)}/documents`;
  if (!isLiveStatus(record.status)) {
    book.add("confirmed", "This application is closed on our record, so no documents are being collected.", "document", href);
    return;
  }
  const needed = documentChecklist(record).filter((item) => item.neededNow);
  const count = (state: (typeof needed)[number]["state"]) => needed.filter((item) => item.state === state).length;
  if (needed.length === 0) {
    book.add("confirmed", "No documents are required at this stage.", "document", href);
    return;
  }
  book.add(
    "confirmed",
    `Documents needed now: ${needed.length}. Verified: ${count("verified")}. Waiting for review: ${count("pending_review")}. ` +
      `Rejected: ${count("rejected")}. Missing: ${count("missing")}. Verified, then found to have a problem: ${count("conflict")}.`,
    "document",
    href,
  );
  for (const item of needed) {
    const name = `"${item.label}"`;
    const neededFor = `Needed for "${item.neededFor}".`;
    if (item.state === "missing") book.add("missing", `${name} is missing. No copy is held. ${neededFor}`, "document", href);
    if (item.state === "conflict") {
      book.add(
        "missing",
        `${name} was verified, but a serious problem has been found since, so it does not count. ${neededFor} ` +
          "Our staff must resolve this in our own record. It is not a request to the customer.",
        "document",
        href,
      );
    }
    if (item.state === "pending_review") {
      book.add("confirmed", `${name} is uploaded and waiting for review. ${neededFor}`, "document", href);
    }
    if (item.state === "rejected") {
      // Newest first, so the reason shown is the latest one.
      const reason = record.documents.find((document) => document.document_type === item.type)?.rejection_reason;
      book.add(
        "missing",
        `${name} was rejected and there is no replacement. ${neededFor}${reason ? ` Reason: ${book.hide("NOTE", reason)}.` : ""}`,
        "document",
        href,
      );
    }
  }
}

function addCaseTasks(book: FactBook, record: CaseRecord, today: string, overdueOnly = false): void {
  const href = `${applicationHref(record.id)}#tasks`;
  const unfinished = record.tasks.filter((task) => isUnfinished(task.status));
  const overdue = unfinished.filter((task) => isOverdue(task, today));
  book.add("confirmed", `Unfinished tasks: ${unfinished.length}. Overdue tasks: ${overdue.length}.`, "task", href);
  const listed = overdueOnly ? overdue : unfinished;
  for (const task of listed.slice(0, TASK_LIMIT)) addTask(book, task, today, record.id);
  if (listed.length > TASK_LIMIT) {
    book.add("confirmed", `Only the first ${TASK_LIMIT} of ${listed.length} tasks are listed here.`, "task", href);
  }
  addTaskGaps(book, unfinished, href);
}

export function applicationSummary(record: CaseRecord, today: string): FactBook {
  const book = new FactBook();
  const href = applicationHref(record.id);
  addCaseHeading(book, record);

  const { scheme_stages: stages } = record.scheme_versions;
  const current = stages.find((stage) => stage.id === record.current_stage_id)!;
  // Newest first, so this is the last time the current stage was recorded.
  const reached = record.events.find((event) => event.to_stage_id === current.id);
  const on = reached ? ` It was reached on ${formatDate(reached.occurred_on)}.` : "";
  book.add("confirmed", `Current stage: "${current.label}".${on}`, "stage", `${href}#stages`);

  const next = stages.find((stage) => stage.position > current.position && !stage.is_skippable);
  if (isLiveStatus(record.status) && next) {
    book.add("confirmed", `The next required stage is "${next.label}". It is done by: "${next.actor}".`, "stage", `${href}#stages`);
  }
  if (record.owner) {
    book.add("confirmed", `The responsible staff member is ${book.hide("PERSON", record.owner.full_name)}.`, "application", href);
  }
  if (isLiveStatus(record.status)) {
    book.add("confirmed", `The last recorded progress was on ${formatDate(record.last_progress_at)}.`, "application", href);
  }
  addDocuments(book, record);
  addCaseTasks(book, record, today);
  if (current.is_official) {
    book.add(
      "missing",
      `The stage "${current.label}" is what our staff recorded. SuryaFlow is not connected to the "National Portal", so check there for the live status.`,
      "stage",
      `${href}#stages`,
    );
  }
  return book;
}

export function missingDocuments(record: CaseRecord): FactBook {
  const book = new FactBook();
  addCaseHeading(book, record);
  addDocuments(book, record);
  return book;
}

export function caseTasks(record: CaseRecord, today: string, overdueOnly: boolean): FactBook {
  const book = new FactBook();
  addCaseHeading(book, record);
  addCaseTasks(book, record, today, overdueOnly);
  return book;
}

export function customerSummary(customer: CustomerRecord, today: string): FactBook {
  const book = new FactBook();
  const name = book.hide("CUSTOMER", customer.full_name);
  const { applications } = customer;
  const live = applications.filter((application) => isLiveStatus(application.status));
  book.add(
    "confirmed",
    `Customer ${name} has applications on record: ${applications.length}. Open or on hold: ${live.length}.`,
    "customer",
    customerHref(customer.id),
  );
  for (const application of applications) {
    const unfinished = application.tasks.filter((task) => isUnfinished(task.status));
    const overdue = unfinished.filter((task) => isOverdue(task, today)).length;
    book.add(
      "confirmed",
      `Application ${book.hide("CASE", formatReference(application.reference_no))} is recorded as ` +
        `"${lower(STATUS_LABELS[application.status])}" at stage "${application.scheme_stages.label}". ` +
        `Last recorded progress: ${formatDate(application.last_progress_at)}. ` +
        `Unfinished tasks: ${unfinished.length}. Overdue tasks: ${overdue}.`,
      "application",
      applicationHref(application.id),
    );
  }
  if (applications.length === 0) {
    book.add("missing", "No application has been recorded for this customer.", "customer", customerHref(customer.id));
  }
  return book;
}

export function workspaceTasks(
  page: TaskPage,
  today: string,
  { overdueOnly, mine }: { overdueOnly: boolean; mine: boolean },
): FactBook {
  const book = new FactBook();
  const href = overdueOnly ? "/tasks?show=overdue" : "/tasks";
  const whose = mine ? "assigned to you" : "for the whole team";
  book.add("confirmed", `${overdueOnly ? "Overdue" : "Unfinished"} tasks ${whose}: ${page.total}.`, "task", href);
  for (const task of page.tasks) {
    const customer = book.hide("CUSTOMER", task.applications.customers.full_name);
    const reference = book.hide("CASE", formatReference(task.applications.reference_no));
    addTask(book, task, today, task.applications.id, ` for ${customer} on ${reference}`);
  }
  if (page.total > page.tasks.length) {
    book.add("confirmed", `Only the first ${page.tasks.length} of ${page.total} tasks are listed here.`, "task", href);
  }
  return book;
}

/** Longest list of cases written out. The count before it always covers all of them. */
export const CASE_LIMIT = 8;

/** Conditions whose text holds only dates and names from our own lists. Any other may repeat typed text. */
const WITHOUT_TYPED_TEXT: ReadonlySet<ConditionCode> = new Set([
  "official_deadline",
  "internal_target",
  "inactive",
  "missing_evidence",
  "missing_document",
  "unverified_document",
]);
const RECORD_KIND = { application: "application", task: "task", document: "document", stage_event: "stage" } as const;

function addCondition(book: FactBook, condition: Condition): void {
  const text = WITHOUT_TYPED_TEXT.has(condition.code) ? `"${condition.text}"` : book.hide("NOTE", condition.text);
  const until = condition.acknowledged
    ? ` Staff set this aside until ${formatDate(condition.acknowledged.until)}: ${book.hide("NOTE", condition.acknowledged.note)}.`
    : "";
  book.add("confirmed", `"${condition.label}": ${text}.${until}`, RECORD_KIND[condition.record.kind], condition.action.href);
}

/** Why a case needs attention, or what to do about it. The monitoring rules decide both. */
export function caseAttention(
  record: CaseRecord,
  attention: AttentionRecord | null,
  today: string,
  wanted: "reasons" | "actions",
): FactBook {
  const book = new FactBook();
  const href = applicationHref(record.id);
  addCaseHeading(book, record);
  if (!isLiveStatus(record.status)) {
    book.add("missing", "The attention rules do not check closed applications, so nothing was checked for this one.", "application", href);
    return book;
  }
  if (record.status === "on_hold") {
    book.add("missing", "Not every attention rule runs while an application is on hold.", "application", href);
  }
  const { state, conditions } = assessCase(attention?.reasons ?? [], { applicationId: record.id, today });
  book.add("confirmed", `The attention rules mark this case "${STATE_LABELS[state]}". Reasons found: ${conditions.length}.`, "application", href);
  if (wanted === "reasons") for (const condition of conditions) addCondition(book, condition);
  // The same action can answer several reasons.
  const actions = new Map(
    conditions.filter((condition) => !condition.acknowledged).map((condition) => [condition.action.label, condition] as const),
  );
  const listed = [...actions.values()].slice(0, wanted === "reasons" ? 1 : TASK_LIMIT);
  for (const { action, label, record: source } of listed) {
    book.add("next", `"${action.label}". This answers "${label}".`, RECORD_KIND[source.kind], action.href);
  }
  if (conditions.length > 0 && listed.length === 0) {
    book.add("confirmed", "Staff have set every reason aside for now.", "application", href);
  }
  return book;
}

export function workspaceAttention(page: AttentionPage, today: string, wanted: "reasons" | "actions"): FactBook {
  const book = new FactBook();
  book.add("confirmed", `Open or on-hold cases that need attention: ${page.total}. Cases that staff set aside are not counted.`, "application", "/applications?attention=1");
  for (const item of page.cases) {
    const { state, conditions, nextAction } = assessCase(item.reasons, { applicationId: item.application_id, today });
    const about = `${book.hide("CASE", formatReference(item.reference_no))} for ${book.hide("CUSTOMER", item.customer_name)}`;
    const labels = [...new Set(conditions.filter((condition) => !condition.acknowledged).map((condition) => `"${condition.label}"`))];
    if (wanted === "actions" && nextAction) {
      book.add("next", `${about}: "${nextAction.label}". Most urgent reason: ${labels[0]}.`, "application", nextAction.href);
    } else {
      book.add(
        "confirmed",
        `${about} is marked "${STATE_LABELS[state]}" at stage "${item.stage_label}". Reasons: ${labels.join(", ")}.`,
        "application",
        applicationHref(item.application_id),
      );
    }
  }
  if (page.total > page.cases.length) {
    book.add("confirmed", `Only the ${page.cases.length} most urgent of ${page.total} cases are listed here.`, "application", "/overview");
  }
  return book;
}
