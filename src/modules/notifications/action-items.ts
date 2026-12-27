/**
 * Turns records that wait for someone into entries of the Action centre. Pure: no database, no clock.
 * What happened and what to do next come from `assessCase()`. This file adds why it matters.
 */
import { assessCase, conditionTone, type ConditionCode, type Reason } from "@/modules/monitoring/rules";

/** What goes wrong when nobody acts. Only what the rule itself says, never a guess about the outcome. */
export const WHY_IT_MATTERS: Record<ConditionCode, string> = {
  official_deadline: "This limit comes from the scheme rules. We cannot move it.",
  document_conflict: "The verified document and the application say different things, so one of them is wrong.",
  blocked_task: "The work stands still until someone removes what is in the way.",
  documents_unchecked: "A changed detail may no longer match the verified documents.",
  unresolved_finding: "The document cannot be verified while a serious problem is open.",
  rejected_document: "A rejected file does not count, so the application is still missing it.",
  overdue_task: "The agreed date has passed and the work is not finished.",
  inactive_owner: "Nobody who can sign in is looking after this application.",
  unassigned_task: "Nobody sees this in their own list, so nobody will do it.",
  internal_target: "This is our own target, not an official limit.",
  inactive: "An application without news is easily forgotten.",
  missing_evidence: "Without a file, nobody can check that this stage was reached.",
  missing_document: "The application is not complete without it.",
  unverified_document: "It does not count as verified until a person has checked it.",
};

/** Causes about one piece of work. Each gets its own entry. The other causes share one entry per application. */
const TASK_CODES: readonly ConditionCode[] = ["blocked_task", "overdue_task", "unassigned_task"];

export type ActionItem = {
  key: string;
  tone: "danger" | "warning" | "neutral";
  /** What happened. */
  title: string;
  /** The record it is about, in words. */
  text: string;
  why: string;
  /** Customer, case number and town. */
  about: string;
  next: { label: string; href: string };
  who: string | null;
  /** Other reasons on the same application. */
  more: number;
};

export type CaseRow = { applicationId: string; ownerId: string | null; about: string; reasons: Reason[] };
export type FinishedRow = { taskId: string; title: string; about: string; note: string | null };

const RANK = { danger: 0, warning: 1, neutral: 2 };

/**
 * The entries for one person, most urgent first: blocked work and work without a person for the whole
 * office, their own late tasks, finished field work to check, and what their own applications wait for.
 */
export function toActionItems(input: {
  cases: CaseRow[];
  finished: FinishedRow[];
  memberId: string;
  today: string;
}): { items: ActionItem[]; setAside: number } {
  const { cases, finished, memberId, today } = input;
  const items: ActionItem[] = [];
  let setAside = 0;
  for (const row of cases) {
    const relevant = assessCase(row.reasons, { applicationId: row.applicationId, today }).conditions.filter((condition) =>
      condition.code === "overdue_task"
        ? condition.responsible?.id === memberId
        : TASK_CODES.includes(condition.code) || row.ownerId === memberId,
    );
    const conditions = relevant.filter((condition) => !condition.acknowledged);
    setAside += relevant.length - conditions.length;
    const ofTasks = conditions.filter((condition) => TASK_CODES.includes(condition.code));
    const ofCase = conditions.filter((condition) => !TASK_CODES.includes(condition.code));
    // A blocked task that is also late is one piece of work, so its most urgent reason speaks for it.
    const seen = new Set<string>();
    const shown = ofTasks.filter((condition) => !seen.has(condition.record.id) && seen.add(condition.record.id));
    for (const condition of [...shown, ...ofCase.slice(0, 1)]) {
      const isTask = TASK_CODES.includes(condition.code);
      items.push({
        key: `${row.applicationId} ${condition.key}`,
        tone: conditionTone(condition.code),
        title: condition.label,
        text: condition.text,
        why: WHY_IT_MATTERS[condition.code],
        about: row.about,
        next: { label: condition.action.label, href: isTask ? `/tasks/${condition.record.id}` : condition.action.href },
        who: condition.responsible?.name ?? null,
        more: isTask ? 0 : ofCase.length - 1,
      });
    }
  }
  for (const row of finished) {
    items.push({
      key: `check ${row.taskId}`,
      tone: "warning",
      title: "Finished, waiting for your check",
      text: row.note ? `${row.title}: “${row.note}”` : row.title,
      why: "The technician is done. The work counts as checked only when the office accepts it.",
      about: row.about,
      next: { label: "Check the finished work", href: `/tasks/${row.taskId}` },
      who: "Anyone in the office",
      more: 0,
    });
  }
  // Stable, so the order of the database stays within each tone.
  items.sort((a, b) => RANK[a.tone] - RANK[b.tone]);
  return { items, setAside };
}

