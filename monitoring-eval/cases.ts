/**
 * Synthetic monitoring cases with the outcome each one should have.
 *
 * The expected outcomes were written from the design, before the rules were first run on them.
 * If a case fails, fix the rule or explain here why the expectation was wrong. Never copy the
 * rule's answer. This set is separate from the document benchmark and shares nothing with it.
 *
 * Every number of days counts back from today. Thresholds are the defaults: 7 days without
 * progress when we act next, 14 when someone else does, 2 days for documents, 3 days of warning.
 */
import type { AttentionState, ConditionCode } from "../src/modules/monitoring/rules";

export type EvalDocument = {
  type: string;
  status: "verified" | "pending_review" | "rejected";
  daysAgo: number;
  /** Verified before, then reopened by a person. */
  reopened?: boolean;
  problem?: { severity: "blocker" | "warning"; status: "open" | "dismissed" };
};
export type EvalTask = {
  status: "open" | "in_progress" | "blocked" | "done" | "cancelled";
  dueInDays: number;
  assignee?: "active" | "former" | "none";
};
export type EvalCase = {
  id: string;
  what: string;
  /** Stage code and how many days ago it was reached. Official stages have evidence unless said otherwise. */
  stages: [code: string, daysAgo: number][];
  withoutEvidence?: boolean;
  lastProgressDaysAgo?: number;
  status?: "open" | "on_hold" | "withdrawn";
  financing?: "self" | "loan";
  owner?: "active" | "former";
  documents?: EvalDocument[];
  tasks?: EvalTask[];
  /** Details changed this long ago and the documents were never compared again. */
  uncomparedForMinutes?: number;
  /** Null state: the case is on hold or closed and is not assessed. */
  expected: { state: AttentionState | null; reasons: ConditionCode[] };
};

const held = (...types: string[]): EvalDocument[] =>
  types.map((type) => ({ type, status: "verified", daysAgo: 1 }));
const INTAKE = ["electricity_bill", "identity_proof", "bank_proof"];
const intake = held(...INTAKE);
const onTrack = { state: "on_track" as const, reasons: [] };

export const MONITORING_CASES: EvalCase[] = [
  // Missing documents
  { id: "M01", what: "Opened today with no documents", stages: [["onboarded", 0]], expected: onTrack },
  { id: "M02", what: "Opened yesterday with no documents", stages: [["onboarded", 1]], expected: onTrack },
  {
    id: "M03", what: "Opened two days ago with no documents", stages: [["onboarded", 2]],
    expected: { state: "needs_attention", reasons: ["missing_document", "missing_document", "missing_document"] },
  },
  {
    id: "M04", what: "Last document uploaded today, not reviewed yet", stages: [["onboarded", 6]],
    documents: [...held("identity_proof", "bank_proof"), { type: "electricity_bill", status: "pending_review", daysAgo: 0 }],
    expected: onTrack,
  },
  {
    id: "M05", what: "A document has waited two days for review", stages: [["onboarded", 5]],
    documents: [...held("identity_proof", "bank_proof"), { type: "electricity_bill", status: "pending_review", daysAgo: 2 }],
    expected: { state: "needs_attention", reasons: ["unverified_document"] },
  },
  // Rejected documents
  {
    id: "M06", what: "Bank proof rejected and not replaced", stages: [["onboarded", 6]],
    documents: [...held("electricity_bill", "identity_proof"), { type: "bank_proof", status: "rejected", daysAgo: 1 }],
    expected: { state: "blocked", reasons: ["rejected_document"] },
  },
  {
    id: "M07", what: "Bank proof rejected, new one uploaded today", stages: [["onboarded", 6]],
    documents: [
      ...held("electricity_bill", "identity_proof"),
      { type: "bank_proof", status: "rejected", daysAgo: 1 },
      { type: "bank_proof", status: "pending_review", daysAgo: 0 },
    ],
    expected: onTrack,
  },
  {
    id: "M08", what: "Bank proof rejected, then a good one verified", stages: [["onboarded", 6]],
    documents: [...intake, { type: "bank_proof", status: "rejected", daysAgo: 3 }],
    expected: onTrack,
  },
  // Inconsistencies
  {
    id: "M09", what: "Uploaded today with a serious problem", stages: [["onboarded", 6]],
    documents: [
      ...held("identity_proof", "bank_proof"),
      { type: "electricity_bill", status: "pending_review", daysAgo: 0, problem: { severity: "blocker", status: "open" } },
    ],
    expected: { state: "blocked", reasons: ["unresolved_finding"] },
  },
  {
    id: "M10", what: "The serious problem was dismissed by a person", stages: [["onboarded", 6]],
    documents: [
      ...held("identity_proof", "bank_proof"),
      { type: "electricity_bill", status: "pending_review", daysAgo: 0, problem: { severity: "blocker", status: "dismissed" } },
    ],
    expected: onTrack,
  },
  {
    id: "M11", what: "Only a minor warning on a new upload", stages: [["onboarded", 6]],
    documents: [
      ...held("identity_proof", "bank_proof"),
      { type: "electricity_bill", status: "pending_review", daysAgo: 0, problem: { severity: "warning", status: "open" } },
    ],
    expected: onTrack,
  },
  {
    id: "M12", what: "A verified bill stopped matching the application", stages: [["onboarded", 6]],
    documents: [
      ...held("identity_proof", "bank_proof"),
      { type: "electricity_bill", status: "verified", daysAgo: 1, problem: { severity: "blocker", status: "open" } },
    ],
    expected: { state: "blocked", reasons: ["document_conflict"] },
  },
  // Inactivity
  {
    id: "M13", what: "Seven days without progress, our step next", stages: [["onboarded", 7]], documents: intake,
    expected: { state: "needs_attention", reasons: ["inactive"] },
  },
  { id: "M14", what: "Six days without progress, our step next", stages: [["onboarded", 6]], documents: intake, expected: onTrack },
  {
    id: "M15", what: "Ten days without progress, customer's step next",
    stages: [["onboarded", 12], ["documents_ready", 10]], documents: intake, expected: onTrack,
  },
  {
    id: "M16", what: "Fourteen days without progress, customer's step next",
    stages: [["onboarded", 16], ["documents_ready", 14]], documents: intake,
    expected: { state: "needs_attention", reasons: ["inactive"] },
  },
  // Official limits and our targets
  {
    id: "M17", what: "Applied three days ago, limit in four days",
    stages: [["onboarded", 5], ["documents_ready", 4], ["applied", 3]], documents: intake, expected: onTrack,
  },
  {
    id: "M18", what: "Applied four days ago, limit in three days",
    stages: [["onboarded", 6], ["documents_ready", 5], ["applied", 4]], documents: intake,
    expected: { state: "needs_attention", reasons: ["official_deadline"] },
  },
  {
    id: "M19", what: "Applied nine days ago, limit passed",
    stages: [["onboarded", 11], ["documents_ready", 10], ["applied", 9]], documents: intake,
    expected: { state: "needs_attention", reasons: ["official_deadline"] },
  },
  {
    id: "M20", what: "Loan case 35 days after vendor selection: no official limit is known, our target passed",
    stages: [["onboarded", 45], ["documents_ready", 42], ["applied", 38], ["vendor_selected", 35], ["agreement_uploaded", 32], ["agreement_approved", 2]],
    financing: "loan", documents: [...intake, ...held("vendor_agreement")],
    expected: { state: "needs_attention", reasons: ["internal_target"] },
  },
  {
    id: "M21", what: "Same dates without a loan: the 30-day limit passed",
    stages: [["onboarded", 45], ["documents_ready", 42], ["applied", 38], ["vendor_selected", 35], ["agreement_uploaded", 32], ["agreement_approved", 2]],
    documents: [...intake, ...held("vendor_agreement")],
    expected: { state: "needs_attention", reasons: ["official_deadline"] },
  },
  {
    id: "M22", what: "Waiting ten days for the DISCOM: behind our target, not inactive",
    stages: [["onboarded", 40], ["documents_ready", 38], ["applied", 34], ["vendor_selected", 31], ["agreement_uploaded", 28], ["agreement_approved", 26], ["installed", 12], ["installation_submitted", 10]],
    documents: [...intake, ...held("vendor_agreement", "site_photo_before", "site_photo_after", "dcr_certificate")],
    expected: { state: "needs_attention", reasons: ["internal_target"] },
  },
  // Tasks
  {
    id: "M23", what: "Task one day overdue", stages: [["onboarded", 3]], documents: intake,
    tasks: [{ status: "open", dueInDays: -1 }], expected: { state: "needs_attention", reasons: ["overdue_task"] },
  },
  {
    id: "M24", what: "Task due today", stages: [["onboarded", 3]], documents: intake,
    tasks: [{ status: "in_progress", dueInDays: 0 }], expected: onTrack,
  },
  {
    id: "M25", what: "Late tasks that are done or cancelled", stages: [["onboarded", 3]], documents: intake,
    tasks: [{ status: "done", dueInDays: -5 }, { status: "cancelled", dueInDays: -5 }], expected: onTrack,
  },
  {
    id: "M26", what: "Blocked task that is not due yet", stages: [["onboarded", 3]], documents: intake,
    tasks: [{ status: "blocked", dueInDays: 5 }], expected: { state: "blocked", reasons: ["blocked_task"] },
  },
  {
    id: "M27", what: "Blocked task that is also overdue", stages: [["onboarded", 3]], documents: intake,
    tasks: [{ status: "blocked", dueInDays: -2 }],
    expected: { state: "blocked", reasons: ["blocked_task", "overdue_task"] },
  },
  // Ownership
  {
    id: "M28", what: "Open task with nobody assigned", stages: [["onboarded", 3]], documents: intake,
    tasks: [{ status: "open", dueInDays: 3, assignee: "none" }],
    expected: { state: "needs_attention", reasons: ["unassigned_task"] },
  },
  {
    id: "M29", what: "Open task of someone who left", stages: [["onboarded", 3]], documents: intake,
    tasks: [{ status: "open", dueInDays: 3, assignee: "former" }],
    expected: { state: "needs_attention", reasons: ["unassigned_task"] },
  },
  {
    id: "M30", what: "Case owner left", stages: [["onboarded", 3]], documents: intake, owner: "former",
    expected: { state: "needs_attention", reasons: ["inactive_owner"] },
  },
  // Evidence
  {
    id: "M31", what: "Official stage caught up without evidence",
    stages: [["onboarded", 5], ["documents_ready", 4], ["applied", 1]], withoutEvidence: true, documents: intake,
    expected: { state: "needs_attention", reasons: ["missing_evidence"] },
  },
  {
    id: "M32", what: "Same, but a screenshot was uploaded later",
    stages: [["onboarded", 5], ["documents_ready", 4], ["applied", 1]], withoutEvidence: true,
    documents: [...intake, { type: "stage_evidence", status: "pending_review", daysAgo: 0 }],
    expected: onTrack,
  },
  // Added after Phase 1, which stops a case until changed details have been compared
  {
    id: "M37", what: "Details changed an hour ago, documents never compared", stages: [["onboarded", 3]],
    documents: intake, uncomparedForMinutes: 60, expected: { state: "blocked", reasons: ["documents_unchecked"] },
  },
  {
    id: "M38", what: "Details changed a minute ago, comparison still running", stages: [["onboarded", 3]],
    documents: intake, uncomparedForMinutes: 1, expected: onTrack,
  },
  {
    id: "M39", what: "A verification from today was reopened", stages: [["onboarded", 3]],
    documents: [
      ...held("identity_proof", "bank_proof"),
      { type: "electricity_bill", status: "pending_review", daysAgo: 0, reopened: true },
    ],
    expected: { state: "needs_attention", reasons: ["unverified_document"] },
  },
  // Cases that are not being worked
  {
    id: "M33", what: "On hold for a month with nothing uploaded", stages: [["onboarded", 30]], status: "on_hold",
    tasks: [{ status: "open", dueInDays: -10 }], expected: { state: null, reasons: [] },
  },
  {
    id: "M34", what: "On hold while an official limit is a day away", status: "on_hold",
    stages: [["onboarded", 9], ["documents_ready", 8], ["applied", 6]], documents: intake,
    expected: { state: "needs_attention", reasons: ["official_deadline"] },
  },
  {
    id: "M35", what: "Withdrawn long ago", stages: [["onboarded", 60]], status: "withdrawn",
    expected: { state: null, reasons: [] },
  },
  // Several at once
  {
    id: "M36", what: "Rejected document, overdue task and no progress", stages: [["onboarded", 12]],
    documents: [...held("electricity_bill", "identity_proof"), { type: "bank_proof", status: "rejected", daysAgo: 9 }],
    tasks: [{ status: "open", dueInDays: -3 }],
    expected: { state: "blocked", reasons: ["rejected_document", "overdue_task", "inactive"] },
  },
];
