import { ListTodo } from "lucide-react";
import type { Metadata } from "next";
import { z } from "zod";
import { Avatar } from "@/components/avatar";
import { DataCell, DataRow, DataTable, RowArrow, RowLink } from "@/components/data-table";
import { LinkTabs } from "@/components/link-tabs";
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

const SHOW_LABELS = { unfinished: "Unfinished", blocked: "Blocked", overdue: "Overdue", review: "To check", done: "Done" } as const;
const showFilter = z.enum(["unfinished", "blocked", "overdue", "review", "done"]).catch("unfinished");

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
      <PageHeader title="Tasks" description="Open a task to update it. New tasks are added from an application." />
      <div className="surface overflow-clip">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b px-5 py-4">
          <LinkTabs
            label="Tasks to show"
            tabs={Object.entries(SHOW_LABELS).map(([value, label]) => ({
              label,
              href: listHref("/tasks", { show: value, person: assigneeId }),
              active: value === show,
            }))}
          />
          <form className="flex w-full items-end gap-2 sm:w-auto">
            <input type="hidden" name="show" value={show} />
            <div className="min-w-0 flex-1 sm:w-52">
              <SelectField
                name="person"
                label="Assigned to"
                placeholder="Anyone"
                defaultValue={assigneeId}
                options={team.map((person) => ({ value: person.id, label: person.full_name }))}
              />
            </div>
            <Button type="submit" variant="outline">
              Apply
            </Button>
          </form>
        </div>
        {tasks.length === 0 ? (
          <EmptyState icon={ListTodo} title="No tasks here">
            Tasks are added from an application.
          </EmptyState>
        ) : (
          <DataTable columns={["Task", "Application", "Assigned to", "When", "Status"]}>
            {tasks.map((task) => {
              const assignee = task.assignee_id ? nameById.get(task.assignee_id) : undefined;
              return (
                <DataRow key={task.id}>
                  <DataCell className="md:max-w-sm">
                    <RowLink href={`/tasks/${task.id}`}>{task.title}</RowLink>
                    {(task.completion_note ?? task.progress_note) && (
                      <p className="text-xs text-muted-foreground">{task.completion_note ?? task.progress_note}</p>
                    )}
                  </DataCell>
                  <DataCell>
                    {task.applications.customers.full_name}
                    <span className="font-mono text-xs text-muted-foreground max-md:ml-2 md:block">
                      {formatReference(task.applications.reference_no)}
                    </span>
                  </DataCell>
                  <DataCell>
                    {assignee ? (
                      <span className="flex items-center gap-2">
                        <Avatar name={assignee} className="size-6 text-[0.625rem]" />
                        {assignee}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Not assigned</span>
                    )}
                  </DataCell>
                  <DataCell className="md:whitespace-nowrap">
                    {task.completed_at ? (
                      <span className="text-muted-foreground">Done {formatDate(task.completed_at)}</span>
                    ) : (
                      <DueDate dueOn={task.due_on} status={task.status} today={today} />
                    )}
                  </DataCell>
                  <DataCell>
                    <TaskBadge status={task.status} />
                  </DataCell>
                  <RowArrow />
                </DataRow>
              );
            })}
          </DataTable>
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
