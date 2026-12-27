import { formatVisit } from "../history";

type Visit = { visit_on: string | null; visit_from: string | null; visit_to: string | null };

/** The planned visit of an unfinished task. Shows nothing when none is planned. */
export function PlannedVisit({ task }: { task: Visit }) {
  if (!task.visit_on) return null;
  return <span className="block text-muted-foreground">Visit {formatVisit(task.visit_on, task.visit_from, task.visit_to)}</span>;
}
