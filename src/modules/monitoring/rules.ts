/**
 * Turns the attention reasons found by the database (view application_attention) into a state,
 * plain words and a next action. Pure: no database, no clock, no model.
 *
 * The database decides which rules are true. This file decides how they read, so every screen
 * and the copilot say the same thing about a case.
 */
import { z } from "zod";
import { formatDate } from "@/lib/format";

export const CONDITION_CODES = [
  "official_deadline",
  "document_conflict",
  "blocked_task",
  "documents_unchecked",
  "unresolved_finding",
  "rejected_document",
  "overdue_task",
  "inactive_owner",
  "unassigned_task",
  "internal_target",
  "inactive",
  "missing_evidence",
  "missing_document",
  "unverified_document",
] as const;
export type ConditionCode = (typeof CONDITION_CODES)[number];

/** Names for filters and lists. */
export const CONDITION_NAMES: Record<ConditionCode, string> = {
  official_deadline: "Official limit near or passed",
  document_conflict: "Document mismatch",
  blocked_task: "Task blocked",
  documents_unchecked: "Documents not compared",
  unresolved_finding: "Problem to resolve",
  rejected_document: "Rejected, not replaced",
  overdue_task: "Task overdue",
  inactive_owner: "No active owner",
  unassigned_task: "Task unassigned",
  internal_target: "Behind our target",
  inactive: "No progress",
  missing_evidence: "Evidence missing",
  missing_document: "Document missing",
  unverified_document: "Waiting for review",
};

export type Priority = "urgent" | "high" | "normal";
/** How soon each kind of cause needs someone. Every screen takes its order of importance and colour from here. */
export const CONDITION_PRIORITY: Record<ConditionCode, Priority> = {
  official_deadline: "urgent",
  document_conflict: "urgent",
  blocked_task: "urgent",
  documents_unchecked: "urgent",
  unresolved_finding: "urgent",
  rejected_document: "urgent",
  overdue_task: "urgent",
  inactive_owner: "high",
  unassigned_task: "high",
  internal_target: "high",
  inactive: "high",
  missing_evidence: "high",
  missing_document: "normal",
  unverified_document: "normal",
};
const PRIORITY_TONES = { urgent: "danger", high: "warning", normal: "neutral" } as const;
/** Red needs someone now, amber soon. Paperwork that is simply still to come stays plain. */
export const conditionTone = (code: ConditionCode) => PRIORITY_TONES[CONDITION_PRIORITY[code]];

export type AttentionState = "on_track" | "needs_attention" | "blocked";
export const STATE_LABELS: Record<AttentionState, string> = {
  on_track: "On track",
  needs_attention: "Needs attention",
  blocked: "Blocked",
};

/** One entry of attention_queue.reasons, already ordered from most to least urgent. */
export const reasonSchema = z.object({
  kind: z.enum(CONDITION_CODES),
  state: z.enum(["needs_attention", "blocked"]),
  key: z.string(),
  detail: z.string(),
  due_on: z.string().nullable(),
  since: z.string().nullable(),
  note: z.string().nullable(),
  record_kind: z.enum(["application", "task", "document", "stage_event"]),
  record_id: z.string(),
  document_type: z.string().nullable(),
  responsible_id: z.string().nullable(),
  responsible_name: z.string().nullable(),
  acknowledged_until: z.string().nullable(),
  acknowledged_note: z.string().nullable(),
  acknowledged_by: z.string().nullable(),
});
export type Reason = z.infer<typeof reasonSchema>;

export type ActionCode =
  | "record_stage"
  | "unblock_task"
  | "resolve_conflict"
  | "repeat_check"
  | "review_problem"
  | "request_replacement"
  | "finish_task"
  | "change_owner"
  | "assign_task"
  | "follow_up"
  | "add_evidence"
  | "request_document"
  | "review_document";

export type RecommendedAction = {
  code: ActionCode;
  label: string;
  href: string;
  /** Title for a new task, or null when a task would only repeat work that already exists. */
  taskTitle: string | null;
};

export type Condition = {
  code: ConditionCode;
  /** Names this cause. A new cause of the same kind has another key. */
  key: string;
  state: Reason["state"];
  label: string;
  text: string;
  record: { kind: Reason["record_kind"]; id: string };
  documentType: string | null;
  dueOn: string | null;
  since: string | null;
  responsible: { id: string; name: string } | null;
  /** Official limits come from the scheme rules. Everything else is the installer's own rule. */
  basis: "official" | "internal";
  acknowledged: { until: string; note: string; by: string } | null;
  action: RecommendedAction;
};

export type Assessment = {
  state: AttentionState;
  conditions: Condition[];
  /** The action for the most urgent condition that nobody has acknowledged. */
  nextAction: RecommendedAction | null;
  allAcknowledged: boolean;
};

export type CaseContext = { applicationId: string; today: string };

const CLOCK = "Asia/Kolkata";
const dayInIndia = (value: string) =>
  value.length === 10 ? value : new Intl.DateTimeFormat("en-CA", { timeZone: CLOCK }).format(new Date(value));

/** Lower-case start for use inside a sentence. Short names such as DCR keep their capitals. */
const inSentence = (name: string) => (/^[A-Z]{2}/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1));

/** Whole calendar days in India from one date or timestamp to a later date. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(dayInIndia(to)) - Date.parse(dayInIndia(from))) / 86_400_000);
}
export const formatDays = (days: number) => `${days} ${days === 1 ? "day" : "days"}`;

const WAITING_ON: Record<string, string> = {
  customer: "The next step is the customer's",
  discom: "The next step is the DISCOM's",
  government: "The next step is with the government",
  installer: "The next step is ours",
};

type Wording = { label: string; text: string; action: RecommendedAction };

function describe(reason: Reason, { applicationId, today }: CaseContext): Wording {
  const { detail, due_on: due, note } = reason;
  // Some details are "name: note". The name alone is used in task titles.
  const name = note && detail.endsWith(`: ${note}`) ? detail.slice(0, -note.length - 2) : detail;
  const page = `/applications/${applicationId}`;
  // Loan limits are met by recording a date of the loan. Every other limit is met by a stage.
  const deadlinePage = reason.key.includes(":loan_") ? `${page}#loan` : page;
  const documentPage =
    reason.record_kind === "document" ? `${page}/documents?document=${reason.record_id}` : `${page}/documents`;
  const waited = reason.since ? `for ${formatDays(Math.max(daysBetween(reason.since, today), 0))}` : "";
  const quoted = note ? `: “${note}”` : "";
  const action = (code: ActionCode, label: string, href: string, taskTitle: string | null = null) => ({
    code,
    label,
    href,
    taskTitle,
  });

  switch (reason.kind) {
    case "official_deadline": {
      const passed = due !== null && due < today;
      return {
        label: passed ? "Official limit passed" : "Official limit near",
        text: `${detail}: ${passed ? "limit was" : "limit is"} ${due ? formatDate(due) : "not dated"}`,
        action: action("record_stage", `Complete “${detail}” or record it if it is done`, deadlinePage, `Complete: ${detail}`),
      };
    }
    case "blocked_task":
      return {
        label: "Task blocked",
        text: `${name}${quoted}`,
        action: action("unblock_task", "Resolve what is blocking the task", `${page}#tasks`),
      };
    case "document_conflict":
      return {
        label: "Document mismatch",
        text: `${name} was verified, but: ${note}`,
        action: action("resolve_conflict", "Correct the application or reopen the document", documentPage, `Resolve mismatch: ${name}`),
      };
    case "documents_unchecked":
      return {
        label: "Documents not compared",
        text: detail,
        action: action("repeat_check", "Save the application details again to repeat the check", `${page}/edit`),
      };
    case "unresolved_finding":
      return {
        label: "Problem to resolve",
        text: `${name} is waiting for review: ${note}`,
        action: action("review_problem", "Review the problem on the document", documentPage, `Review problem: ${name}`),
      };
    case "rejected_document":
      return {
        label: "Rejected, not replaced",
        text: `${detail}${quoted}`,
        action: action("request_replacement", `Ask for a new ${inSentence(detail)}`, `${page}/documents`, `Get a replacement: ${detail}`),
      };
    case "overdue_task":
      return {
        label: "Task overdue",
        text: `${detail}, due ${due ? formatDate(due) : "earlier"}`,
        action: action("finish_task", "Finish the task or change its date", `${page}#tasks`),
      };
    case "inactive_owner":
      return {
        label: "No active owner",
        text: `${detail} no longer has access`,
        action: action("change_owner", "Choose a new owner", `${page}/edit`),
      };
    case "unassigned_task":
      return {
        label: "Task unassigned",
        text: note ? `${detail}. ${note} no longer has access` : detail,
        action: action("assign_task", "Assign the task", `${page}#tasks`),
      };
    case "internal_target":
      return {
        label: "Behind our target",
        text: `${detail}: our target was ${due ? formatDate(due) : "earlier"}`,
        action: action("follow_up", `Follow up on “${detail}”`, deadlinePage, `Follow up: ${detail}`),
      };
    case "inactive":
      return {
        label: "No progress",
        text: `${detail}. ${WAITING_ON[note ?? ""] ?? "No later stage is left"}`,
        action: action("follow_up", "Follow up, then record what happened", page, "Follow up on this application"),
      };
    case "missing_evidence":
      return {
        label: "Evidence missing",
        text: `No screenshot, receipt or letter is on file for “${detail}”`,
        action: action("add_evidence", "Upload evidence for the current stage", `${page}/documents`, `Get evidence: ${detail}`),
      };
    case "missing_document":
      return {
        label: "Document missing",
        text: detail,
        action: action("request_document", `Request the ${inSentence(detail)}`, `${page}/documents`, `Collect: ${detail}`),
      };
    case "unverified_document":
      return {
        label: "Waiting for review",
        text: `${detail}${waited ? `, ${waited}` : ""}`,
        action: action("review_document", `Review the ${inSentence(detail)}`, documentPage, `Review: ${detail}`),
      };
  }
}

export function assessCase(reasons: Reason[], context: CaseContext): Assessment {
  const conditions = reasons.map((reason): Condition => ({
    code: reason.kind,
    key: reason.key,
    state: reason.state,
    ...describe(reason, context),
    record: { kind: reason.record_kind, id: reason.record_id },
    documentType: reason.document_type,
    dueOn: reason.due_on,
    since: reason.since,
    responsible:
      reason.responsible_id && reason.responsible_name
        ? { id: reason.responsible_id, name: reason.responsible_name }
        : null,
    basis: reason.kind === "official_deadline" ? "official" : "internal",
    acknowledged: reason.acknowledged_until
      ? { until: reason.acknowledged_until, note: reason.acknowledged_note ?? "", by: reason.acknowledged_by ?? "" }
      : null,
  }));
  const state: AttentionState = conditions.some((condition) => condition.state === "blocked")
    ? "blocked"
    : conditions.length > 0
      ? "needs_attention"
      : "on_track";
  return {
    state,
    conditions,
    nextAction: conditions.find((condition) => !condition.acknowledged)?.action ?? null,
    allAcknowledged: conditions.length > 0 && conditions.every((condition) => condition.acknowledged !== null),
  };
}
