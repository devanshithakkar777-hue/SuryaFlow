import { CalendarCheck } from "lucide-react";
import { PriorityBadge } from "@/components/priority-badge";
import { Badge } from "@/components/ui/badge";
import { formatVisit } from "../history";
import { labelOf, REVIEW_LABELS, type TaskStatus } from "../labels";
import { DueDate } from "./due-date";
import { TaskBadge } from "./task-badge";

type Task = {
  status: TaskStatus;
  due_on: string | null;
  priority: string;
  visit_on: string | null;
  visit_from: string | null;
  visit_to: string | null;
  review: string | null;
};

const REVIEW_TONES: Record<string, "warning" | "success" | "danger"> = {
  waiting: "warning",
  accepted: "success",
  returned: "danger",
};

/** Status, priority, review, visit and due date of one task, in words as well as colour. */
export function TaskFacts({ task, today }: { task: Task; today: string }) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      {/* Waiting for the office already says that the work is done. */}
      {task.review !== "waiting" && <TaskBadge status={task.status} />}
      {task.priority === "high" && <PriorityBadge level="high" />}
      {task.review && (
        <Badge variant={REVIEW_TONES[task.review] ?? "neutral"}>{labelOf(REVIEW_LABELS, task.review)}</Badge>
      )}
      {task.visit_on && (
        <span className="inline-flex items-center gap-1.5">
          <CalendarCheck className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          Visit {formatVisit(task.visit_on, task.visit_from, task.visit_to)}
        </span>
      )}
      {task.status !== "done" && <DueDate dueOn={task.due_on} status={task.status} today={today} />}
    </span>
  );
}
