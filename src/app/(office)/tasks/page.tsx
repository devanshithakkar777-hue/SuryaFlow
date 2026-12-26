import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { SelectField } from "@/components/select-field";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { formatDate, formatReference, todayInIndia } from "@/lib/format";
import { listHref, pageParam, param, type SearchParams } from "@/lib/search-params";
import { listTeam } from "@/modules/identity/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { DueDate } from "@/modules/tasks/components/due-date";
import { TaskBadge } from "@/modules/tasks/components/task-badge";
import { listTasks, TASK_PAGE_SIZE } from "@/modules/tasks/queries";

export const metadata: Metadata = { title: "Tasks" };

const showFilter = z.enum(["unfinished", "overdue", "done"]).catch("unfinished");

export default async function TasksPage({ searchParams }: { searchParams: SearchParams }) {
  await requireMember(OFFICE_ROLES);
  const params = await searchParams;
  const show = showFilter.parse(param(params, "show"));
  const assigneeId = z.uuid().or(z.literal("")).catch("").parse(param(params, "person"));
  const page = pageParam(params);
  const [{ tasks, total }, team] = await Promise.all([listTasks({ show, assigneeId, page }), listTeam()]);
  const nameById = new Map(team.map((person) => [person.id, person.full_name]));
  const today = todayInIndia();
  return (
    <>
      <PageHeader title="Tasks" description="Open an application to add or update its tasks." />
      <div className="rounded-md border bg-card">
        <form className="flex flex-wrap items-end gap-3 border-b px-4 py-3">
          <div className="w-full sm:w-44">
            <SelectField
              name="show"
              label="Show"
              defaultValue={show}
              options={[
                { value: "unfinished", label: "Unfinished" },
                { value: "overdue", label: "Overdue" },
                { value: "done", label: "Done" },
              ]}
            />
          </div>
          <div className="w-full sm:w-52">
            <SelectField
              name="person"
              label="Assigned to"
              placeholder="Anyone"
              defaultValue={assigneeId}
              options={team.map((person) => ({ value: person.id, label: person.full_name }))}
            />
          </div>
          <Button type="submit" variant="outline">
            Show
          </Button>
        </form>
        {tasks.length === 0 ? (
          <EmptyState title="No tasks here">Tasks are added from an application.</EmptyState>
        ) : (
          <ul className="divide-y">
            {tasks.map((task) => (
              <li
                key={task.id}
                className="grid gap-x-4 gap-y-1 px-4 py-2.5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.5fr)_6rem] md:items-baseline"
              >
                <div className="min-w-0">
                  <p className="font-medium">{task.title}</p>
                  {(task.completion_note ?? task.progress_note) && (
                    <p className="text-xs text-muted-foreground">{task.completion_note ?? task.progress_note}</p>
                  )}
                </div>
                <Link
                  href={`/applications/${task.applications.id}#tasks`}
                  className="underline underline-offset-2"
                >
                  {task.applications.customers.full_name}{" "}
                  <span className="font-mono text-xs">{formatReference(task.applications.reference_no)}</span>
                </Link>
                <span>{task.assignee_id ? nameById.get(task.assignee_id) : "Not assigned"}</span>
                {task.completed_at ? (
                  <span className="text-muted-foreground">Done {formatDate(task.completed_at)}</span>
                ) : (
                  <DueDate dueOn={task.due_on} status={task.status} today={today} />
                )}
                <span>
                  <TaskBadge status={task.status} />
                </span>
              </li>
            ))}
          </ul>
        )}
        <Pager
          page={page}
          pageSize={TASK_PAGE_SIZE}
          total={total}
          hrefFor={(target) => listHref("/tasks", { show, person: assigneeId, page: target })}
        />
      </div>
    </>
  );
}
