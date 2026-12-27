import Link from "next/link";
import { Section } from "@/components/section";
import { addDays, todayInIndia } from "@/lib/format";
import { listOfficeOptions } from "@/modules/identity/queries";
import { DueDate } from "@/modules/tasks/components/due-date";
import { TaskBadge } from "@/modules/tasks/components/task-badge";
import { isUnfinished } from "@/modules/tasks/labels";
import { listFollowUps, whyNoFollowUp } from "../contacts";
import { FollowUpForm } from "./follow-up-form";

type Props = {
  source: "message" | "contact";
  sourceId: string;
  applicationId: string | null;
  title: string;
  memberId: string;
};

/** Days until a reminder unless the person picks another day. */
const DEFAULT_DAYS = 3;

/** Reminders to get back to the customer. Each is a task, so it shows up and becomes overdue like any other. */
export async function FollowUps({ source, sourceId, applicationId, title, memberId }: Props) {
  const [tasks, people, whyNot] = await Promise.all([
    listFollowUps(source, sourceId),
    listOfficeOptions(),
    whyNoFollowUp(applicationId),
  ]);
  const today = todayInIndia();
  const hasOpen = tasks.some((task) => isUnfinished(task.status));
  return (
    <Section id="follow-up" title="Follow-up reminder">
      {tasks.length > 0 && (
        <ul className="divide-y">
          {tasks.map((task) => (
            <li key={task.id} className="space-y-1.5 px-5 py-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/tasks/${task.id}`} className="link">
                  {task.title}
                </Link>
                <TaskBadge status={task.status} />
              </div>
              <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span>{task.assignee_name ?? "Not assigned"}</span>
                <DueDate dueOn={task.due_on} status={task.status} today={today} />
              </p>
            </li>
          ))}
        </ul>
      )}
      {!hasOpen && (
        <div className={tasks.length > 0 ? "border-t p-5" : "p-5"}>
          {whyNot ? (
            <p className="text-muted-foreground">{whyNot}</p>
          ) : (
            <FollowUpForm
              source={source}
              sourceId={sourceId}
              suggested={{ title, dueOn: addDays(today, DEFAULT_DAYS), assigneeId: memberId }}
              people={people.map(({ value, label }) => ({ value, label }))}
              today={today}
            />
          )}
        </div>
      )}
    </Section>
  );
}
