import { addDays, formatDate, formatReference } from "@/lib/format";
import { isLiveStatus, STATUS_LABELS } from "@/modules/applications/labels";
import { documentChecklist } from "@/modules/applications/progress";
import { formatVisit } from "@/modules/tasks/history";
import { isUnfinished, TASK_STATUS_LABELS } from "@/modules/tasks/labels";
import { assessCase, STATE_LABELS, type Condition, type ConditionCode } from "@/modules/monitoring/rules";
import type {
  AttentionPage,
  AttentionRecord,
  CaseRecord,
  CustomerRecord,
  PersonRecord,
  TaskPage,
  TaskRecord,
  TeamWork,
  VisitPages,
} from "./retrieval";

export type FactGroup = "confirmed" | "next" | "missing";
export type RecordKind = "application" | "customer" | "task" | "document" | "stage" | "person";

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
  hide(kind: NameKind, typed: string): string {
    // Notes end a sentence here, so their own full stop would be doubled.
    const value = kind === "NOTE" ? typed.replace(/\.(”?)$/, "$1") : typed;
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
const taskHref = (id: string) => `/tasks/${id}`;
const customerHref = (id: string) => `/customers/${id}`;
const lower = (label: string) => label.toLowerCase();
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

/** Longest list of tasks written out. The count before it always covers all of them. */
export const TASK_LIMIT = 10;

export const isOverdue = (task: Pick<TaskRecord, "status" | "due_on">, today: string) =>
  isUnfinished(task.status) && task.due_on !== null && task.due_on < today;

function addTask(book: FactBook, task: TaskRecord, today: string, caseText = ""): void {
  const due = !task.due_on
    ? "has no due date"
    : task.due_on < today
      ? `is overdue. It was due on ${formatDate(task.due_on)}, ${days(daysBetween(task.due_on, today))} ago`
      : `is due on ${formatDate(task.due_on)}`;
  const assigned = task.assignee ? `Assigned to ${book.hide("PERSON", task.assignee.full_name)}` : "Not assigned to anyone";
  const note = task.status === "blocked" && task.progress_note ? ` Note: ${book.hide("NOTE", task.progress_note)}.` : "";
  const visit = task.visit_on ? ` Planned visit: ${formatVisit(task.visit_on, task.visit_from, task.visit_to)}.` : "";
  book.add(
    "confirmed",
    `Task “${book.hide("TASK", task.title)}”${caseText} ${due}.${visit} Task status: "${TASK_STATUS_LABELS[task.status]}". ${assigned}.${note}`,
    "task",
    taskHref(task.id),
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
  for (const task of listed.slice(0, TASK_LIMIT)) addTask(book, task, today);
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

const tasksOf = (personId: string) => `/tasks?person=${personId}`;
type PlacedTask = TaskPage["tasks"][number];
const placeOf = (book: FactBook, { applications }: PlacedTask) =>
  ` for ${book.hide("CUSTOMER", applications.customers.full_name)} on ${book.hide("CASE", formatReference(applications.reference_no))}`;

function addPlacedTasks(book: FactBook, page: TaskPage, today: string, href: string): void {
  for (const task of page.tasks) addTask(book, task, today, placeOf(book, task));
  if (page.total > page.tasks.length) {
    book.add("confirmed", `Only the first ${page.tasks.length} of ${page.total} tasks are listed here.`, "task", href);
  }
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
  addPlacedTasks(book, page, today, href);
  return book;
}

/** What one colleague has to do, across all cases. */
export function personTasks(person: PersonRecord, all: TaskPage, overdue: number, today: string): FactBook {
  const book = new FactBook();
  const href = tasksOf(person.id);
  const name = book.hide("PERSON", person.full_name);
  book.add("confirmed", `Unfinished tasks assigned to ${name}: ${all.total}. Overdue tasks: ${overdue}.`, "person", href);
  if (!person.is_active) {
    const work = all.total > 0 ? " Unfinished tasks need another person." : "";
    book.add("missing", `${name} no longer has access to SuryaFlow.${work}`, "person", href);
  }
  addPlacedTasks(book, all, today, href);
  return book;
}

const VISIT_WINDOW_DAYS = 7;
const MAX_PEOPLE = 20;

/** How many unfinished tasks each colleague has. The most loaded person comes first. */
export function teamWork({ people, tasks, total }: TeamWork, today: string): FactBook {
  const book = new FactBook();
  const lastDay = addDays(today, VISIT_WINDOW_DAYS);
  const count = (list: TeamWork["tasks"]) => ({
    unfinished: list.length,
    overdue: list.filter((task) => isOverdue(task, today)).length,
    blocked: list.filter((task) => task.status === "blocked").length,
    visits: list.filter((task) => task.visit_on && task.visit_on >= today && task.visit_on <= lastDay).length,
  });
  const all = count(tasks);
  book.add("confirmed", `Unfinished tasks for the whole team: ${total}. Overdue: ${all.overdue}. Blocked: ${all.blocked}.`, "task", "/tasks");
  const rows = people
    .map((person) => ({ person, ...count(tasks.filter((task) => task.assignee_id === person.id)) }))
    .filter((row) => row.person.is_active || row.unfinished > 0)
    .sort((a, b) => b.unfinished - a.unfinished || b.overdue - a.overdue);
  for (const { person, unfinished, overdue, blocked, visits } of rows.slice(0, MAX_PEOPLE)) {
    book.add(
      person.is_active ? "confirmed" : "missing",
      `${book.hide("PERSON", person.full_name)} has unfinished tasks: ${unfinished}. Overdue: ${overdue}. Blocked: ${blocked}. ` +
        `Visits planned in the next ${VISIT_WINDOW_DAYS} days: ${visits}.${person.is_active ? "" : " This person no longer has access."}`,
      "person",
      tasksOf(person.id),
    );
  }
  if (rows.length > MAX_PEOPLE) {
    book.add("confirmed", `Only the ${MAX_PEOPLE} people with the most tasks of ${rows.length} are listed here.`, "person", "/analytics");
  }
  const unassigned = tasks.filter((task) => !task.assignee_id).length;
  if (unassigned > 0) {
    book.add("missing", `Unfinished tasks not assigned to anyone: ${unassigned}.`, "task", "/tasks?show=needs_owner");
  }
  if (total > tasks.length) {
    book.add("missing", `Only ${tasks.length} of ${total} unfinished tasks were counted per person.`, "task", "/tasks");
  }
  return book;
}

/** Planned visits from today on. The dates come from tasks, so a visit nobody planned there is not known. */
export function upcomingVisits(pages: VisitPages, whose: string, href: string, book = new FactBook()): FactBook {
  const { coming, passed, undated } = pages;
  const addVisits = (group: FactGroup, page: TaskPage) => {
    for (const task of page.tasks) {
      const assigned = task.assignee ? `Assigned to ${book.hide("PERSON", task.assignee.full_name)}` : "Not assigned to anyone";
      const blocked = task.status === "blocked" ? ` Task status: "${TASK_STATUS_LABELS.blocked}".` : "";
      book.add(
        group,
        `Visit on ${formatVisit(task.visit_on!, task.visit_from, task.visit_to)}${placeOf(book, task)}: ` +
          `“${book.hide("TASK", task.title)}”. ${assigned}.${blocked}`,
        "task",
        taskHref(task.id),
      );
    }
    if (page.total > page.tasks.length) {
      book.add(group, `Only the first ${page.tasks.length} of ${page.total} visits are listed here.`, "task", href);
    }
  };
  book.add("confirmed", `Visits planned ${whose}, from today on: ${coming.total}.`, "task", href);
  addVisits("confirmed", coming);
  if (passed.total > 0) {
    book.add("missing", `Visits whose planned day has passed while the task is unfinished: ${passed.total}.`, "task", href);
    addVisits("missing", passed);
  }
  if (undated > 0) book.add("missing", `Unfinished field tasks with no planned visit day: ${undated}.`, "task", href);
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

function addCondition(book: FactBook, condition: Condition, about = "", more = ""): void {
  const text = WITHOUT_TYPED_TEXT.has(condition.code) ? `"${condition.text}"` : book.hide("NOTE", condition.text);
  const until = condition.acknowledged
    ? ` Staff set this aside until ${formatDate(condition.acknowledged.until)}: ${book.hide("NOTE", condition.acknowledged.note)}.`
    : "";
  book.add("confirmed", `${about}"${condition.label}": ${text}.${more}${until}`, RECORD_KIND[condition.record.kind], condition.action.href);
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
  book.add("confirmed", `Open or on-hold applications that need attention: ${page.total}. Applications that staff set aside are not counted.`, "application", "/applications?attention=1");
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
    book.add("confirmed", `Only the ${page.cases.length} most urgent of ${page.total} applications are listed here.`, "application", "/overview");
  }
  return book;
}

const aboutCase = (book: FactBook, item: AttentionRecord) =>
  `${book.hide("CASE", formatReference(item.reference_no))} for ${book.hide("CUSTOMER", item.customer_name)}: `;

type Dated = { item: AttentionRecord; condition: Condition; dueOn: string };

/** Applications past an official limit or our own target, and official limits that are close. */
export function overdueApplications({ cases, total }: AttentionPage, today: string): FactBook {
  const book = new FactBook();
  const href = "/monitoring";
  const dated: Dated[] = [];
  let taskOnly = 0;
  for (const item of cases) {
    const { conditions } = assessCase(item.reasons, { applicationId: item.application_id, today });
    const limits = conditions.flatMap((condition) =>
      condition.dueOn && (condition.code === "official_deadline" || condition.code === "internal_target")
        ? [{ item, condition, dueOn: condition.dueOn }]
        : [],
    );
    dated.push(...limits);
    if (!limits.some(({ dueOn }) => dueOn < today) && conditions.some(({ code }) => code === "overdue_task")) taskOnly += 1;
  }
  const earliestFirst = (a: Dated, b: Dated) => a.dueOn.localeCompare(b.dueOn);
  const past = dated.filter(({ dueOn }) => dueOn < today);
  const official = past.filter(({ condition }) => condition.basis === "official").sort(earliestFirst);
  const internal = past.filter(({ condition }) => condition.basis === "internal").sort(earliestFirst);
  const near = dated.filter(({ dueOn }) => dueOn >= today).sort(earliestFirst);
  const applications = (list: Dated[]) => new Set(list.map(({ item }) => item.application_id)).size;

  book.add(
    "confirmed",
    `Applications past a limit or target: ${applications(past)}. Past an official limit: ${applications(official)}. ` +
      `Past our own target: ${applications(internal)}. Close to an official limit: ${applications(near)}.`,
    "application",
    href,
  );
  const ordered = [...official, ...near, ...internal];
  for (const { item, condition, dueOn } of ordered.slice(0, TASK_LIMIT)) {
    const away = daysBetween(today, dueOn);
    const when = away === 0 ? "That is today" : away > 0 ? `Days left: ${away}` : `Days past: ${-away}`;
    addCondition(book, condition, aboutCase(book, item), ` ${when}.`);
  }
  if (ordered.length > TASK_LIMIT) {
    book.add("confirmed", `Only the first ${TASK_LIMIT} of ${ordered.length} limits and targets are listed here.`, "application", href);
  }
  if (taskOnly > 0) {
    book.add(
      "confirmed",
      `Applications with an overdue task that are not past a limit or target: ${taskOnly}.`,
      "task",
      "/tasks?show=overdue",
    );
  }
  book.add("missing", "A stage with no recorded limit or target cannot show as overdue here.", "application", href);
  addUnchecked(book, cases.length, total, href);
  return book;
}

/** Applications with no recorded progress for longer than the installer's own setting allows. */
export function stalledApplications({ cases, total }: AttentionPage, today: string): FactBook {
  const book = new FactBook();
  const href = "/monitoring?reason=inactive";
  const stalled = cases
    .flatMap((item) => {
      const { conditions } = assessCase(item.reasons, { applicationId: item.application_id, today });
      const condition = conditions.find(({ code }) => code === "inactive");
      return condition ? [{ item, condition }] : [];
    })
    .sort((a, b) => (a.condition.since ?? "").localeCompare(b.condition.since ?? ""));
  book.add("confirmed", `Applications with no recorded progress for longer than our own limit: ${total}.`, "application", href);
  for (const { item, condition } of stalled.slice(0, CASE_LIMIT)) {
    addCondition(book, condition, aboutCase(book, item), ` Current stage: "${item.stage_label}".`);
  }
  if (total > CASE_LIMIT) {
    book.add("confirmed", `Only the ${CASE_LIMIT} longest of ${total} are listed here.`, "application", href);
  }
  book.add("missing", "Applications on hold are not checked for progress. Work that nobody recorded is not known here.", "application", href);
  return book;
}

function addUnchecked(book: FactBook, checked: number, total: number, href: string): void {
  if (total > checked) book.add("missing", `Only ${checked} of ${total} applications were checked.`, "application", href);
}
