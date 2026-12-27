import { BLOCKER_LABELS, isUnfinished, labelOf, OUTCOME_LABELS, type TaskStatus } from "./labels";

type Task = {
  status: TaskStatus;
  review: string | null;
  blocker: string | null;
  outcome: string | null;
  due_on: string | null;
  visit_on: string | null;
  progress_note: string | null;
  completion_note: string | null;
};
type Context = {
  today: string;
  /** False on a closed application, whose tasks stay as they are. */
  live: boolean;
  /** Name of the person assigned, or null when nobody who can sign in has the task. */
  holder: string | null;
  /** Name of the person looking after the application. */
  caseOwner: string;
};

export type NextStep = {
  tone: "danger" | "warning" | "neutral";
  /** What happened, or where the work stands. */
  title: string;
  /** Why it matters and what to do. */
  text: string;
  /** What the person who reported it wrote. */
  quote: string | null;
  /** Who acts next. Null: nobody has to. */
  who: string | null;
};

/** Where a task stands and who has to do something, for the top of its page. Pure, no clock. */
export function nextStepOf(task: Task, { today, live, holder, caseOwner }: Context): NextStep {
  const quote = task.completion_note ?? task.progress_note;
  if (task.review === "waiting") {
    return {
      tone: "warning",
      title: "Finished, waiting for the office",
      text: `${labelOf(OUTCOME_LABELS, task.outcome ?? "completed")}. Accept the work or send it back below.`,
      quote,
      who: "Anyone in the office",
    };
  }
  if (!isUnfinished(task.status)) {
    const cancelled = task.status === "cancelled";
    return {
      tone: "neutral",
      title: cancelled ? "This task was cancelled" : "This task is done",
      text: cancelled ? "Nobody needs to do anything." : "Nothing is left to do.",
      quote,
      who: null,
    };
  }
  if (!live) {
    return {
      tone: "neutral",
      title: "The application is closed",
      text: "The task stays as it was. Reopen the application to continue.",
      quote,
      who: null,
    };
  }
  if (task.status === "blocked") {
    return {
      tone: "danger",
      title: task.blocker ? `Blocked: ${labelOf(BLOCKER_LABELS, task.blocker)}` : "Blocked",
      text: "The work stands still until this is solved. Then set the task to “In progress” so the technician can go on.",
      quote,
      who: caseOwner,
    };
  }
  if (!holder) {
    return {
      tone: "warning",
      title: "Nobody has this task",
      text: "Nobody sees it in their own list. Choose a person who can do it.",
      quote,
      who: caseOwner,
    };
  }
  if (task.due_on && task.due_on < today) {
    return {
      tone: "danger",
      title: "The due date has passed",
      text: "Finish the work, or agree on a new date and say why.",
      quote,
      who: holder,
    };
  }
  if (task.review === "returned") {
    return { tone: "warning", title: "Sent back for more work", text: "The office asked for something to be done again.", quote, who: holder };
  }
  return {
    tone: "neutral",
    title: task.status === "in_progress" ? "Work has started" : "Ready to start",
    text: task.visit_on ? "The visit is planned." : "No visit is planned.",
    quote,
    who: holder,
  };
}
