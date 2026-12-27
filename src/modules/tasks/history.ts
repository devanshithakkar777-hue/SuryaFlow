import { formatDate } from "@/lib/format";
import { labelOf, TASK_STATUS_LABELS } from "./labels";

export type TaskEvent = {
  id: number;
  kind: string;
  from_value: string | null;
  to_value: string | null;
  reason: string | null;
  actor_id: string | null;
  at: string;
};

const date = (value: string | null) => (value ? formatDate(value) : "no date");

/** "10:00 to 12:00", or an empty text without a time. */
export const formatHours = (from?: string | null, to?: string | null) =>
  [from, to].filter(Boolean).map((time) => time!.slice(0, 5)).join(" to ");

/** "2026-12-28 10:00:00 12:00:00" as people write it. */
export function formatVisit(on: string, from?: string | null, to?: string | null): string {
  return [formatDate(on), formatHours(from, to)].filter(Boolean).join(", ");
}

/** What happened, as the words after a person's name. */
export function describeEvent(event: TaskEvent, fullNameOf: (id: string) => string): string {
  const nameOf = (id: string) => fullNameOf(id).replace(/^(You$|The (?=office))/, (word) => word.toLowerCase());
  const { kind, from_value: from, to_value: to } = event;
  switch (kind) {
    case "created":
      return to ? `added the task for ${nameOf(to)}` : "added the task";
    case "status":
      return `changed it from ${labelOf(TASK_STATUS_LABELS, from ?? "")} to ${labelOf(TASK_STATUS_LABELS, to ?? "")}`;
    case "note":
      return "added a note";
    case "assigned":
      return to ? `gave it to ${nameOf(to)}` : "removed the person it was assigned to";
    case "due_date":
      return `changed the due date from ${date(from)} to ${date(to)}`;
    case "visit":
      return to
        ? `planned the visit: ${formatVisit(...(to.split(" ") as [string, string?, string?]))}`
        : "cancelled the planned visit";
    case "review":
      return to === "accepted" ? "checked and accepted the work" : "sent it back for more work";
    default:
      return "changed the details";
  }
}
