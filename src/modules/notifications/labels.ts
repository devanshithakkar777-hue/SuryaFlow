import type { StaffRole } from "@/modules/identity/roles";

/** What each message says. Shown before the task's title. */
export const MESSAGE_LABELS = {
  task_assigned: "New task for you",
  task_moved: "Given to someone else",
  task_rescheduled: "New dates",
  task_returned: "Sent back for more work",
  task_reopened: "Opened again",
  task_cancelled: "No longer needed",
  task_blocked: "Work is blocked",
  task_to_check: "Finished, waiting for your check",
} as const;
export type MessageKind = keyof typeof MESSAGE_LABELS;

/** The page about a message, for this person. A technician cannot open a task that was handed over or cancelled. */
export function messageTarget(kind: MessageKind, taskId: string, role: StaffRole): string {
  if (role !== "field") return `/tasks/${taskId}`;
  return kind === "task_moved" || kind === "task_cancelled" ? "/field" : `/field/tasks/${taskId}`;
}
