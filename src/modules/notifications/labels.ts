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
/** What the reader does with each message. */
export const MESSAGE_NEXT: Record<keyof typeof MESSAGE_LABELS, string> = {
  task_assigned: "Read the task and plan it",
  task_moved: "Nothing to do. Someone else has it now",
  task_rescheduled: "Check the new dates",
  task_returned: "Read the reason and finish the work",
  task_reopened: "Read why it was opened again",
  task_cancelled: "Nothing to do",
  task_blocked: "Read what is in the way and clear it",
  task_to_check: "Check the work, then accept it or send it back",
};

export type MessageKind = keyof typeof MESSAGE_LABELS;

/** The page about a message, for this person. A technician cannot open a task that was handed over or cancelled. */
export function messageTarget(kind: MessageKind, taskId: string, role: StaffRole): string {
  if (role !== "field") return `/tasks/${taskId}`;
  return kind === "task_moved" || kind === "task_cancelled" ? "/field" : `/field/tasks/${taskId}`;
}
