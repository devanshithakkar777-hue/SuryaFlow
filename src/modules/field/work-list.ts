import { isUnfinished, type TaskStatus } from "@/modules/tasks/labels";

type Work = { status: TaskStatus; due_on: string | null; visit_on: string | null; visit_from?: string | null };

const SECTIONS = [
  { key: "today", title: "Today" },
  { key: "overdue", title: "Overdue" },
  { key: "blocked", title: "Blocked" },
  { key: "upcoming", title: "Upcoming" },
  { key: "undated", title: "No date" },
] as const;
export type SectionKey = (typeof SECTIONS)[number]["key"];

function sectionOf({ status, due_on: dueOn, visit_on: visitOn }: Work, today: string): SectionKey {
  if (dueOn && dueOn < today) return "overdue";
  if (status === "blocked") return "blocked";
  // The planned visit says when to go; without one, the due date does. A missed visit is for today.
  const planned = visitOn ?? dueOn;
  if (!planned) return "undated";
  return planned <= today ? "today" : "upcoming";
}

/** When to be there today. Work without a time comes after the visits with one. */
const clockOf = (task: Work, today: string) => (task.visit_on === today && task.visit_from) || "24:00";

/**
 * A technician's unfinished work: today first, then what is late or stuck, then what comes later.
 * Each task appears once and keeps the order it came in, except that today's visits go by the clock.
 * A late task is listed as late even when its visit is today. Empty sections are left out.
 * Dates are YYYY-MM-DD in Indian time.
 */
export function groupWork<T extends Work>(tasks: readonly T[], today: string) {
  const unfinished = tasks.filter((task) => isUnfinished(task.status));
  return SECTIONS.map((section) => ({
    ...section,
    tasks: unfinished
      .filter((task) => sectionOf(task, today) === section.key)
      .sort((a, b) => (section.key === "today" ? clockOf(a, today).localeCompare(clockOf(b, today)) : 0)),
  })).filter((section) => section.tasks.length > 0);
}

/** The one change to offer as the main button. It is always one that nextStatuses allows. */
export function mainAction(status: TaskStatus): { status: TaskStatus; label: string } | null {
  switch (status) {
    case "open":
      return { status: "in_progress", label: "Start work" };
    case "blocked":
      return { status: "in_progress", label: "Resume work" };
    case "in_progress":
      return { status: "done", label: "Mark completed" };
    default:
      return null;
  }
}
