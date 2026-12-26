import { Disclosure } from "@/components/disclosure";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { formatDate } from "@/lib/format";
import { isUnfinished, type TaskStatus } from "../labels";
import { DueDate } from "./due-date";
import { TaskBadge } from "./task-badge";
import { TaskForm } from "./task-form";
import { TaskStatusForm } from "./task-status-form";

type Task = {
  id: string;
  title: string;
  instructions: string | null;
  assignee_id: string | null;
  due_on: string | null;
  status: TaskStatus;
  progress_note: string | null;
  completion_note: string | null;
  completed_at: string | null;
};
type Props = {
  applicationId: string;
  tasks: Task[];
  /** Everyone who can be given a task. */
  people: { value: string; label: string }[];
  /** Includes people who have left, so old tasks keep their name. */
  nameById: Map<string, string>;
  canAdd: boolean;
  today: string;
};

/** The tasks of one application, unfinished first. */
export function TaskSection({ applicationId, tasks, people, nameById, canAdd, today }: Props) {
  const sorted = [...tasks].sort((a, b) => Number(isUnfinished(b.status)) - Number(isUnfinished(a.status)));
  return (
    <Section id="tasks" title="Tasks">
      {tasks.length === 0 && <EmptyState title="No tasks yet">Add one to give someone the next piece of work.</EmptyState>}
      <ul className="divide-y">
        {sorted.map((task) => (
          <li key={task.id}>
            <div className="space-y-1 px-4 pt-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="font-medium">{task.title}</p>
                <TaskBadge status={task.status} />
              </div>
              {task.instructions && <p>{task.instructions}</p>}
              <p className="text-xs text-muted-foreground">
                {task.assignee_id ? nameById.get(task.assignee_id) : "Not assigned"},{" "}
                {task.completed_at ? (
                  `done ${formatDate(task.completed_at)}`
                ) : (
                  <DueDate dueOn={task.due_on} status={task.status} today={today} />
                )}
              </p>
              {(task.completion_note ?? task.progress_note) && (
                <p className="border-l-2 pl-2 text-muted-foreground">{task.completion_note ?? task.progress_note}</p>
              )}
            </div>
            <Disclosure label={isUnfinished(task.status) ? "Update" : "Reopen"}>
              <TaskStatusForm key={task.status} taskId={task.id} status={task.status} isOffice />
            </Disclosure>
            {isUnfinished(task.status) && (
              <Disclosure label="Change task or person">
                <TaskForm applicationId={applicationId} people={people} task={task} />
              </Disclosure>
            )}
          </li>
        ))}
      </ul>
      {canAdd && (
        <div className="border-t">
          <Disclosure label="Add a task">
            <TaskForm applicationId={applicationId} people={people} />
          </Disclosure>
        </div>
      )}
    </Section>
  );
}
