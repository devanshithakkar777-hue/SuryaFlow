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
