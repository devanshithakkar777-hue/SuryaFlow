import { Zap } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AttentionItem } from "@/components/attention-item";
import { DetailList } from "@/components/detail-list";
import { Disclosure } from "@/components/disclosure";
import { PageHeader } from "@/components/page-header";
import { PriorityBadge } from "@/components/priority-badge";
import { Section } from "@/components/section";
import { formatDate, formatDateTime, formatReference, todayInIndia } from "@/lib/format";
import { cn } from "@/lib/utils";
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
import { formatVisit } from "@/modules/tasks/history";
import { CATEGORY_LABELS, isUnfinished, labelOf, OUTCOME_LABELS, RULE_LABELS } from "@/modules/tasks/labels";
import { nextStepOf } from "@/modules/tasks/next-step";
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
  const today = todayInIndia();
  const { files, events, ...details } = task;
  const step = nextStepOf(task, {
    today,
    live,
    holder: holder?.is_active ? holder.full_name : null,
    caseOwner: nameOf(application.owner_id),
  });
  return (
    <>
      <PageHeader
        back={{ href: "/tasks", label: "Tasks" }}
        title={task.title}
        description={<TaskFacts task={task} today={today} />}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-6">
          <Section id="now" title="Where it stands">
            <ul>
              <AttentionItem tone={step.tone} title={step.title} who={step.who ? `Next: ${step.who}` : undefined}>
                <p>{step.text}</p>
                {step.quote && (
                  <blockquote className="mt-2 border-l-2 border-border-strong pl-3 text-foreground">{step.quote}</blockquote>
                )}
              </AttentionItem>
            </ul>
            {task.review === "waiting" && (
              <div className="border-t">
                <h3 className="-mb-3 px-5 pt-4 font-semibold">Check finished work</h3>
                <ReviewForm taskId={task.id} version={task.version} canReturn={live} />
              </div>
            )}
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
          <Section id="instructions" title="What to do" note={labelOf(CATEGORY_LABELS, task.category)}>
            <p className={cn("p-5 break-words whitespace-pre-line", !task.instructions && "text-muted-foreground")}>
              {task.instructions ?? "No instructions were written."}
            </p>
            {task.rule && (
              <p className="flex items-start gap-2 border-t px-5 py-3 text-muted-foreground">
                <Zap className="mt-0.5 size-4 shrink-0" aria-hidden />
                {labelOf(RULE_LABELS, task.rule)}
              </p>
            )}
          </Section>
          <Checklist items={task.checklist} canChange={live && open} />
          <Section id="files" title="Photos and files" note={task.evidence_required ? "Needed to finish" : undefined}>
            <div className="p-5">
              <TaskFiles files={files} nameOf={nameOf} previews />
            </div>
          </Section>
        </div>
        <div className="grid min-w-0 gap-6 md:max-xl:grid-cols-2 md:max-xl:items-start">
          <Section id="details" title="Details">
            <DetailList
              items={[
                [
                  "Application",
                  <>
                    <Link href={`/applications/${application.id}`} className="link">
                      {application.customers.full_name}
                    </Link>
                    <span className="block text-xs text-muted-foreground">
                      <span className="font-mono">{formatReference(application.reference_no)}</span>, {application.site_city}
                    </span>
                  </>,
                ],
                [
                  "Assigned to",
                  <>
                    {holder?.full_name ?? "Not assigned"}
                    {holder && !holder.is_active && open && (
                      <span className="block text-destructive">Access is off. Give this task to someone else.</span>
                    )}
                  </>,
                ],
                ["Due", task.due_on ? formatDate(task.due_on) : "No due date"],
                ["Visit", task.visit_on ? formatVisit(task.visit_on, task.visit_from, task.visit_to) : "Not planned"],
                ["Priority", <PriorityBadge key="priority" level={task.priority === "high" ? "high" : "normal"} />],
                ["To finish", task.evidence_required ? "Needs a photo or file" : "No photo needed"],
                ...(task.completed_at ? [["Finished", formatDateTime(task.completed_at)] as const] : []),
                ...(task.outcome ? [["Result", labelOf(OUTCOME_LABELS, task.outcome)] as const] : []),
              ]}
            />
          </Section>
          <TaskHistory events={events} nameOf={nameOf} />
        </div>
      </div>
    </>
  );
}
