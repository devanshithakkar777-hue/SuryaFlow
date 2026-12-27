import { ListTodo, UserRound } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { Disclosure } from "@/components/disclosure";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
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
  const open = tasks.filter((task) => isUnfinished(task.status)).length;
  return (
    <Section id="tasks" title="Tasks" note={tasks.length > 0 ? `${open} open of ${tasks.length}` : undefined}>
      {tasks.length === 0 && (
        <EmptyState icon={ListTodo} title="No tasks yet">
          Add one to give someone the next piece of work.
        </EmptyState>
      )}
      <ul className="divide-y">
        {sorted.map((task) => {
          const person = task.assignee_id ? nameById.get(task.assignee_id) : undefined;
          const note = task.completion_note ?? task.progress_note;
          return (
            <li key={task.id}>
              <div className="flex gap-3 px-5 pt-4 pb-2">
                {person ? (
                  <Avatar name={person} className="mt-0.5 size-7 text-[0.6875rem]" />
                ) : (
                  <span
                    className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border border-dashed border-border-strong text-muted-foreground"
                    aria-hidden
                  >
                    <UserRound className="size-3.5" />
                  </span>
                )}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <Link href={`/tasks/${task.id}`} className="link min-w-0 font-medium break-words">
                      {task.title}
                    </Link>
                    <TaskBadge status={task.status} />
                  </div>
                  <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>{person ?? "Not assigned"}</span>
                    {task.completed_at ? (
                      <span>Done {formatDate(task.completed_at)}</span>
                    ) : (
                      <DueDate dueOn={task.due_on} status={task.status} today={today} />
                    )}
                    {!task.completed_at && <PlannedVisit task={task} />}
                  </p>
                  {task.instructions && isUnfinished(task.status) && (
                    <p className="line-clamp-3 break-words">{task.instructions}</p>
                  )}
                  {note && (
                    <p
                      className={cn(
                        "border-l-2 pl-3 break-words",
                        task.status === "blocked"
                          ? "border-destructive text-foreground"
                          : "border-border-strong text-muted-foreground",
                      )}
                    >
                      {note}
                    </p>
                  )}
                </div>
              </div>
              {canChange && (
                <Disclosure label={isUnfinished(task.status) ? "Update" : "Reopen"}>
                  <TaskStatusForm key={task.status} taskId={task.id} status={task.status} isOffice />
                </Disclosure>
              )}
            </li>
          );
        })}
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
