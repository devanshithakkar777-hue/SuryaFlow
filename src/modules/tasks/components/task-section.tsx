import { ListTodo } from "lucide-react";
import Link from "next/link";
import { Disclosure } from "@/components/disclosure";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { formatDate } from "@/lib/format";
import { isUnfinished, type TaskStatus } from "../labels";
import { listChecklists } from "../queries";
import { DueDate } from "./due-date";
import { PlannedVisit } from "./planned-visit";
import { TaskBadge } from "./task-badge";
import { TaskForm } from "./task-form";
import { TaskStatusForm } from "./task-status-form";

type Task = {
  id: string;
  title: string;
  instructions: string | null;
  assignee_id: string | null;
  due_on: string | null;
  visit_on: string | null;
  visit_from: string | null;
  visit_to: string | null;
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
  /** False on a closed application: its tasks stay as they are. */
  canChange: boolean;
  today: string;
};

/** The tasks of one application, unfinished first. */
export async function TaskSection({ applicationId, tasks, people, nameById, canChange, today }: Props) {
  const checklists = canChange ? (await listChecklists()).filter((checklist) => checklist.is_active) : [];
  const sorted = [...tasks].sort((a, b) => Number(isUnfinished(b.status)) - Number(isUnfinished(a.status)));
  return (
    <Section id="tasks" title="Tasks">
      {tasks.length === 0 && (
        <EmptyState icon={ListTodo} title="No tasks yet">
          Add one to give someone the next piece of work.
        </EmptyState>
      )}
      <ul className="divide-y">
        {sorted.map((task) => (
          <li key={task.id}>
            <div className="space-y-1.5 px-5 pt-4 pb-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <Link href={`/tasks/${task.id}`} className="link font-medium">
                  {task.title}
                </Link>
                <TaskBadge status={task.status} />
              </div>
              {task.instructions && <p>{task.instructions}</p>}
              <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span>{task.assignee_id ? nameById.get(task.assignee_id) : "Not assigned"}</span>
                {task.completed_at ? (
                  <span>Done {formatDate(task.completed_at)}</span>
                ) : (
                  <DueDate dueOn={task.due_on} status={task.status} today={today} />
                )}
                {!task.completed_at && <PlannedVisit task={task} />}
              </p>
              {(task.completion_note ?? task.progress_note) && (
                <p className="border-l-2 border-solar pl-3 text-muted-foreground">
                  {task.completion_note ?? task.progress_note}
                </p>
              )}
            </div>
            {canChange && (
              <Disclosure label={isUnfinished(task.status) ? "Update" : "Reopen"}>
                <TaskStatusForm key={task.status} taskId={task.id} status={task.status} isOffice />
              </Disclosure>
            )}
          </li>
        ))}
      </ul>
      {canChange && (
        <div className="border-t">
          <Disclosure label="Add a task">
            <TaskForm
              applicationId={applicationId}
              people={people}
              checklists={checklists.map((checklist) => ({ value: checklist.id, label: checklist.name }))}
            />
          </Disclosure>
        </div>
      )}
    </Section>
  );
}
