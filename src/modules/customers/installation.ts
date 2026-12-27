import type { TaskStatus } from "@/modules/tasks/labels";

export type InstallationTask = {
  id: string;
  application_id: string;
  status: TaskStatus;
  due_on: string | null;
  visit_on: string | null;
  visit_from: string | null;
  visit_to: string | null;
  completed_at: string | null;
  assignee: { full_name: string } | null;
};

export type InstallationPlan = {
  state: "installed" | "finished" | "blocked" | "planned" | "late" | "no_date" | "none";
  /** The day it was installed, finished or is planned for. */
  on: string | null;
  from: string | null;
  to: string | null;
  technician: string | null;
  taskId: string | null;
};

const soonestFirst = (a: InstallationTask, b: InstallationTask) =>
  (a.visit_on ?? "9999").localeCompare(b.visit_on ?? "9999");

/**
 * When the system goes on the roof and who does it, for one application. It comes from the tasks of the kind
 * "Installation"; a recorded "Installed on site" stage always wins. Nothing is guessed when no task exists.
 */
export function installationPlan(
  tasks: InstallationTask[],
  installedOn: string | null,
  today: string,
): InstallationPlan {
  const live = tasks.filter((task) => task.status !== "done" && task.status !== "cancelled").sort(soonestFirst);
  const done = tasks
    .filter((task) => task.status === "done")
    .sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));
  const task = installedOn ? (done[0] ?? null) : (live[0] ?? done[0] ?? null);
  const plan = {
    on: null,
    from: null,
    to: null,
    technician: task?.assignee?.full_name ?? null,
    taskId: task?.id ?? null,
  };
  if (installedOn) return { ...plan, state: "installed", on: installedOn };
  if (!task) return { ...plan, state: "none" };
  if (task.status === "done") return { ...plan, state: "finished", on: task.completed_at };
  const visit = { on: task.visit_on, from: task.visit_from, to: task.visit_to };
  if (task.status === "blocked") return { ...plan, ...visit, state: "blocked" };
  if (!task.visit_on) return { ...plan, state: "no_date", on: task.due_on };
  return { ...plan, ...visit, state: task.visit_on < today ? "late" : "planned" };
}
