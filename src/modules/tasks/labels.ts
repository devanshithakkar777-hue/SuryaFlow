import type { Database } from "@/lib/supabase/database.types";

export type TaskStatus = Database["public"]["Enums"]["task_status"];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  open: "To do",
  in_progress: "In progress",
  blocked: "Blocked",
  done: "Done",
  cancelled: "Cancelled",
};

export const UNFINISHED: readonly TaskStatus[] = ["open", "in_progress", "blocked"];
export const isUnfinished = (status: TaskStatus) => UNFINISHED.includes(status);

/** The changes a person can choose. The database applies the same rule. */
export function nextStatuses(status: TaskStatus, isOffice: boolean): TaskStatus[] {
  if (!isUnfinished(status)) return isOffice ? ["open"] : [];
  const choices: TaskStatus[] = isOffice
    ? ["done", "in_progress", "blocked", "open", "cancelled"]
    : ["done", "in_progress", "blocked"];
  return choices.filter((choice) => choice !== status || choice === "in_progress" || choice === "blocked");
}

export const PRIORITY_LABELS = { normal: "Normal", high: "High" } as const;

export const CATEGORY_LABELS = {
  site_visit: "Site visit",
  installation: "Installation",
  inspection: "Inspection visit",
  quality_check: "Quality check",
  documents: "Documents",
  follow_up: "Follow-up",
  handover: "Handover",
  other: "Other",
} as const;

export const BLOCKER_LABELS = {
  customer_away: "Customer is away",
  no_access: "Cannot get to the roof or site",
  material_missing: "Material or tool is missing",
  weather: "Weather",
  safety: "Not safe to work",
  other: "Something else",
} as const;

export const OUTCOME_LABELS = { completed: "Everything is done", follow_up: "Another visit or fix is needed" } as const;

export const REVIEW_LABELS = {
  waiting: "Waiting for office check",
  accepted: "Checked by office",
  returned: "Sent back by office",
} as const;

/** Why a fixed rule added a task. */
export const RULE_LABELS = {
  collect_documents: "Added automatically when the application was created. It closes when every document is added.",
  replace_document: "Added automatically because a document was rejected. It closes when a new file is added.",
  resolve_problem: "Added automatically because a document has a serious problem. It closes when the problem is gone.",
} as const;

export const SECTION_LABELS = {
  site_preparation: "Site preparation",
  installation: "Installation work",
  quality_review: "Our quality check",
  evidence: "Photos and files",
  handover: "Handover",
} as const;

/** The label for a stored code. An unknown code is shown as it is, never hidden. */
export const labelOf = (labels: Record<string, string>, code: string) => labels[code] ?? code;
export const toOptions = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));
