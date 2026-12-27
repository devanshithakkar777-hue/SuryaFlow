import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Disclosure } from "@/components/disclosure";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { formatDateTime, formatReference, todayInIndia } from "@/lib/format";
import { listTeam } from "@/modules/identity/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { Checklist } from "@/modules/tasks/components/checklist";
import { ReviewForm } from "@/modules/tasks/components/review-form";
import { TaskFacts } from "@/modules/tasks/components/task-facts";
import { TaskFiles } from "@/modules/tasks/components/task-files";
import { TaskForm } from "@/modules/tasks/components/task-form";
import { TaskHistory } from "@/modules/tasks/components/task-history";
import { TaskStatusForm } from "@/modules/tasks/components/task-status-form";
import { BLOCKER_LABELS, CATEGORY_LABELS, isUnfinished, labelOf, OUTCOME_LABELS, RULE_LABELS } from "@/modules/tasks/labels";
import { getTask, getTaskCase, listChecklists } from "@/modules/tasks/queries";

export const metadata: Metadata = { title: "Task" };

export default async function TaskPage({ params }: { params: Promise<{ taskId: string }> }) {
  await requireMember(OFFICE_ROLES);
  const { taskId } = await params;
  const task = z.uuid().safeParse(taskId).success ? await getTask(taskId) : null;
  if (!task) notFound();
  const [application, team, checklists] = await Promise.all([
    getTaskCase(task.application_id),
    listTeam(),
    listChecklists(),
  ]);
  if (!application) notFound();

  const personById = new Map(team.map((person) => [person.id, person]));
  const nameOf = (id: string) => personById.get(id)?.full_name ?? "Former member";
  const holder = task.assignee_id ? personById.get(task.assignee_id) : undefined;
  const live = application.status === "open" || application.status === "on_hold";
  const open = isUnfinished(task.status);
  const { files, events, ...details } = task;
  const note = task.completion_note ?? task.progress_note;
  return (
    <>
      <PageHeader
        back={{ href: "/tasks", label: "Tasks" }}
        title={task.title}
        description={<TaskFacts task={task} today={todayInIndia()} />}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          {task.review === "waiting" && (
            <Section id="review" title="Check finished work">
              <ReviewForm taskId={task.id} version={task.version} canReturn={live} />
            </Section>
          )}
          <Section id="details" title="Details" note={labelOf(CATEGORY_LABELS, task.category)}>
            {task.rule && (
              <p className="border-b px-5 py-3 text-muted-foreground">{labelOf(RULE_LABELS, task.rule)}</p>
            )}
            <dl className="grid gap-4 p-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Application</dt>
                <dd>
                  <Link href={`/applications/${application.id}`} className="link">
                    {application.customers.full_name}
                  </Link>
                  , {formatReference(application.reference_no)}, {application.site_city}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Assigned to</dt>
                <dd>
                  {holder?.full_name ?? "Not assigned"}
                  {holder && !holder.is_active && open && (
                    <span className="block text-destructive">Access is off. Give this task to someone else.</span>
                  )}
                </dd>
              </div>
              {task.instructions && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">Instructions</dt>
                  <dd className="whitespace-pre-line">{task.instructions}</dd>
                </div>
              )}
              {(note || task.blocker || task.outcome) && (
                <div className="border-l-2 border-solar pl-3 sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">
                    {task.status === "blocked" ? "Blocked" : task.completed_at ? "Finished" : "Latest note"}
                    {task.completed_at && `, ${formatDateTime(task.completed_at)}`}
                  </dt>
                  <dd className="break-words">
                    {task.blocker && <p className="font-medium">{labelOf(BLOCKER_LABELS, task.blocker)}</p>}
                    {task.outcome && <p className="font-medium">{labelOf(OUTCOME_LABELS, task.outcome)}</p>}
                    {note}
                  </dd>
                </div>
              )}
            </dl>
            {live ? (
              <div className="divide-y border-t">
                <Disclosure label={open ? "Update status" : "Reopen"}>
                  <TaskStatusForm key={task.version} taskId={task.id} status={task.status} version={task.version} isOffice />
                </Disclosure>
                {open && (
                  <Disclosure label="Change task, person or visit">
                    <TaskForm
                      key={task.version}
                      applicationId={application.id}
                      task={details}
                      people={team
                        .filter((person) => person.is_active)
                        .map((person) => ({ value: person.id, label: person.full_name }))}
                      checklists={checklists
                        .filter((checklist) => checklist.is_active)
                        .map((checklist) => ({ value: checklist.id, label: checklist.name }))}
                    />
                  </Disclosure>
                )}
              </div>
            ) : (
              <p className="border-t px-5 py-4 text-muted-foreground">
                The application is closed, so this task cannot be edited or reopened.
              </p>
            )}
          </Section>
          <Checklist items={task.checklist} canChange={live && open} />
          <Section id="files" title="Photos and files" note={task.evidence_required ? "Needed to finish" : undefined}>
            <div className="p-5">
              <TaskFiles files={files} nameOf={nameOf} />
            </div>
          </Section>
        </div>
        <TaskHistory events={events} nameOf={nameOf} />
      </div>
    </>
  );
}
