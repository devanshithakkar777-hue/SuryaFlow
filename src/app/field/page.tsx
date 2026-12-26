import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { formatDate, todayInIndia } from "@/lib/format";
import { requireMember } from "@/modules/identity/session";
import { DueDate } from "@/modules/tasks/components/due-date";
import { TaskBadge } from "@/modules/tasks/components/task-badge";
import { listMyFieldTasks, listMyFinishedTasks } from "@/modules/tasks/queries";

export const metadata: Metadata = { title: "My tasks" };

export default async function FieldPage() {
  const member = await requireMember(["field"]);
  const [tasks, finished] = await Promise.all([listMyFieldTasks(member.id), listMyFinishedTasks(member.id)]);
  const today = todayInIndia();
  return (
    <>
      <PageHeader title="My tasks" description={formatDate(today)} />
      <div className="space-y-5">
        <div className="rounded-md border bg-card">
          {tasks.length === 0 ? (
            <EmptyState title="No open tasks">New tasks appear here when the office assigns them to you.</EmptyState>
          ) : (
            <ul className="divide-y">
              {tasks.map((task) => (
                <li key={task.id}>
                  <Link
                    href={`/field/tasks/${task.id}`}
                    className="flex items-center gap-3 p-4 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                  >
                    <span className="min-w-0 flex-1 space-y-1">
                      <span className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-base font-medium">{task.title}</span>
                        {task.status !== "open" && <TaskBadge status={task.status} />}
                      </span>
                      <span className="block">
                        {task.site.customer_name}, {task.site.site_city}
                      </span>
                      <span className="block">
                        <DueDate dueOn={task.due_on} status={task.status} today={today} />
                      </span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        {finished.length > 0 && (
          <Section id="finished" title="Recently finished">
            <ul className="divide-y">
              {finished.map((task) => (
                <li key={task.id} className="px-4 py-3">
                  <p>{task.title}</p>
                  <p className="text-xs text-muted-foreground">
                    Done {formatDate(task.completed_at!)}
                    {task.completion_note && `, ${task.completion_note}`}
                  </p>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>
    </>
  );
}
