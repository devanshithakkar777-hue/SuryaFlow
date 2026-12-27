import { CircleCheck, ListTodo, SearchX, Zap } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { Avatar } from "@/components/avatar";
import { DataCell, DataRow, DataTable, RowArrow, RowLink } from "@/components/data-table";
import { LinkTabs } from "@/components/link-tabs";
import { Metric, MetricStrip } from "@/components/metric-strip";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { PriorityBadge } from "@/components/priority-badge";
import { SearchForm } from "@/components/search-form";
import { SelectField } from "@/components/select-field";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate, formatReference, todayInIndia } from "@/lib/format";
import { listHref, pageParam, param, type SearchParams } from "@/lib/search-params";
import { cn } from "@/lib/utils";
import { listTeam } from "@/modules/identity/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { DueDate } from "@/modules/tasks/components/due-date";
import { TaskBadge } from "@/modules/tasks/components/task-badge";
import { formatVisit } from "@/modules/tasks/history";
import { CATEGORY_LABELS, REVIEW_LABELS, toOptions } from "@/modules/tasks/labels";
import { countTasks, listTasks, TASK_PAGE_SIZE, TASK_SORTS, TASK_VIEWS, type TaskView } from "@/modules/tasks/queries";

export const metadata: Metadata = { title: "Tasks" };

const VIEWS: Record<TaskView, { label: string; empty: string; hint: string }> = {
  unfinished: { label: "All open", empty: "No open tasks", hint: "Add a task from an application, and it appears here." },
  mine: { label: "Mine", empty: "Nothing is assigned to you", hint: "Tasks given to you appear here." },
  needs_owner: {
    label: "Needs an owner",
    empty: "Every open task has an owner",
    hint: "A task appears here when nobody is assigned, or when that person can no longer sign in.",
  },
  overdue: { label: "Overdue", empty: "Nothing is overdue", hint: "Open tasks appear here the day after their due date." },
  due_soon: {
    label: "Due soon",
    empty: "Nothing is due today or in the next two days",
    hint: "Tasks appear here as their due date comes closer.",
  },
  blocked: {
    label: "Blocked",
    empty: "Nothing is blocked",
    hint: "A task appears here as soon as a technician or the office reports what is in the way.",
  },
  review: {
    label: "To check",
    empty: "No finished field work to check",
    hint: "Work a technician finishes waits here until the office accepts it or sends it back.",
  },
  done: { label: "Done", empty: "No finished tasks yet", hint: "Finished tasks stay here with their notes and photos." },
};
/** Views where an empty list is good news. */
const GOOD_WHEN_EMPTY: readonly TaskView[] = ["needs_owner", "overdue", "blocked", "review"];
const SORT_LABELS = { due: "Due date", priority: "Priority", newest: "Newest" };
const viewParam = z.enum(TASK_VIEWS).catch("unfinished");
const sortParam = z.enum(TASK_SORTS).catch("due");
const personParam = z.uuid().or(z.literal("")).catch("");

export default async function TasksPage({ searchParams }: { searchParams: SearchParams }) {
  const member = await requireMember(OFFICE_ROLES);
  const params = await searchParams;
  const view = viewParam.parse(param(params, "show"));
  const filters = {
    search: param(params, "q"),
    assigneeId: personParam.parse(param(params, "person")),
    category: param(params, "type") in CATEGORY_LABELS ? param(params, "type") : "",
    highOnly: param(params, "high") === "1",
    sort: sortParam.parse(param(params, "sort")),
  };
  const page = pageParam(params);
  const [{ tasks, total }, counts, team] = await Promise.all([
    listTasks({ view, memberId: member.id, page, ...filters }),
    countTasks(),
    listTeam(),
  ]);
  const today = todayInIndia();
  const filtered = Boolean(filters.search || filters.assigneeId || filters.category || filters.highOnly);
  const kept = {
    q: filters.search,
    person: filters.assigneeId,
    type: filters.category,
    high: filters.highOnly ? "1" : "",
    sort: filters.sort === "due" ? "" : filters.sort,
  };
  return (
    <>
      <PageHeader
        title="Tasks"
        description="Open a task to update it. New tasks are added from an application."
        actions={
          <Button asChild variant="outline">
            <Link href="/applications">Choose an application</Link>
          </Button>
        }
      />
      <MetricStrip className="mb-6">
        <Metric
          label="Overdue"
          value={counts.overdue ?? 0}
          note="Past their due date"
          tone={counts.overdue ? "danger" : "neutral"}
          href="/tasks?show=overdue"
        />
        <Metric
          label="Blocked"
          value={counts.blocked ?? 0}
          note="Something is in the way"
          tone={counts.blocked ? "danger" : "neutral"}
          href="/tasks?show=blocked"
        />
        <Metric
          label="To check"
          value={counts.review ?? 0}
          note="Finished field work"
          tone={counts.review ? "warning" : "neutral"}
          href="/tasks?show=review"
        />
        <Metric label="Due soon" value={counts.due_soon ?? 0} note="Today or the next two days" href="/tasks?show=due_soon" />
      </MetricStrip>
      <div className="surface overflow-clip">
        <div className="border-b px-5 py-4">
          <LinkTabs
            label="Tasks to show"
            tabs={TASK_VIEWS.map((value) => ({
              label: VIEWS[value].label,
              count: value === "done" ? undefined : (counts[value] ?? 0),
              href: listHref("/tasks", { show: value, ...kept }),
              active: value === view,
            }))}
          />
        </div>
        <SearchForm
          label="Find a task"
          placeholder="Task, customer, town or SF number"
          value={filters.search}
          clearHref={filtered ? listHref("/tasks", { show: view }) : undefined}
        >
          <input type="hidden" name="show" value={view} />
          <div className="w-[calc(50%-0.375rem)] sm:w-44">
            <SelectField
              name="person"
              label="Assigned to"
              placeholder="Anyone"
              defaultValue={filters.assigneeId}
              options={team.map((person) => ({ value: person.id, label: person.full_name }))}
            />
          </div>
          <div className="w-[calc(50%-0.375rem)] sm:w-40">
            <SelectField
              name="type"
              label="Type of work"
              placeholder="Any type"
              defaultValue={filters.category}
              options={toOptions(CATEGORY_LABELS)}
            />
          </div>
          <div className="w-[calc(50%-0.375rem)] sm:w-32">
            <SelectField name="sort" label="Sort by" defaultValue={filters.sort} options={toOptions(SORT_LABELS)} />
          </div>
          <label className="flex h-11 items-center gap-2 md:h-9">
            <input
              key={String(filters.highOnly)}
              type="checkbox"
              name="high"
              value="1"
              defaultChecked={filters.highOnly}
              className="size-4 accent-primary"
            />
            High priority
          </label>
        </SearchForm>
        {tasks.length === 0 ? (
          <EmptyState
            icon={filtered ? SearchX : GOOD_WHEN_EMPTY.includes(view) ? CircleCheck : ListTodo}
            title={filtered ? "No task matches" : VIEWS[view].empty}
            action={
              filtered && (
                <Button asChild variant="outline">
                  <Link href={listHref("/tasks", { show: view })}>Clear the filters</Link>
                </Button>
              )
            }
          >
            {filtered ? "Try another word, or clear the filters to see every task in this view." : VIEWS[view].hint}
          </EmptyState>
        ) : (
          <DataTable columns={["Task", "Application", "Assigned to", "When", "Status"]}>
            {tasks.map((task) => (
              <DataRow key={task.id}>
                <DataCell className="lg:max-w-sm">
                  <RowLink href={`/tasks/${task.id}`}>{task.title}</RowLink>
                  {(task.completion_note ?? task.progress_note) && (
                    <p
                      className={cn(
                        "line-clamp-2 text-[0.8125rem] break-words",
                        task.status === "blocked" ? "text-destructive" : "text-muted-foreground",
                      )}
                    >
                      {task.completion_note ?? task.progress_note}
                    </p>
                  )}
                  {task.rule && (
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Zap className="size-3" aria-hidden />
                      Added automatically
                    </p>
                  )}
                </DataCell>
                <DataCell>
                  {task.customer_name}
                  <span className="block text-xs text-muted-foreground">
                    <span className="font-mono">{formatReference(task.reference_no)}</span>, {task.site_city}
                  </span>
                </DataCell>
                <DataCell>
                  {task.assignee_name ? (
                    <span className="flex items-center gap-2">
                      <Avatar name={task.assignee_name} className="size-6 text-[0.625rem]" />
                      <span>
                        {task.assignee_name}
                        {task.needs_owner && <span className="block text-xs text-destructive">Access is off</span>}
                      </span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Not assigned</span>
                  )}
                </DataCell>
                <DataCell className="lg:whitespace-nowrap">
                  {task.completed_at ? (
                    <span className="text-muted-foreground">Done {formatDate(task.completed_at)}</span>
                  ) : (
                    <DueDate dueOn={task.due_on} status={task.status} today={today} />
                  )}
                  {task.visit_on && !task.completed_at && (
                    <span className="block text-xs text-muted-foreground">
                      Visit {formatVisit(task.visit_on, task.visit_from, task.visit_to)}
                    </span>
                  )}
                </DataCell>
                <DataCell>
                  <span className="flex flex-wrap items-center gap-2">
                    {task.review === "waiting" ? (
                      <Badge variant="warning">{REVIEW_LABELS.waiting}</Badge>
                    ) : (
                      <TaskBadge status={task.status} />
                    )}
                    {task.priority === "high" && <PriorityBadge level="high" />}
                  </span>
                </DataCell>
                <RowArrow />
              </DataRow>
            ))}
          </DataTable>
        )}
        <Pager
          page={page}
          pageSize={TASK_PAGE_SIZE}
          total={total}
          hrefFor={(target) => listHref("/tasks", { show: view, ...kept, page: target })}
        />
      </div>
    </>
  );
}
