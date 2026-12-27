import { ArrowRight, CalendarCheck, CalendarClock, CalendarX, FolderOpen } from "lucide-react";
import Link from "next/link";
import { AttentionItem } from "@/components/attention-item";
import { DataCell, DataRow, DataTable, RowArrow, RowLink } from "@/components/data-table";
import { DetailList } from "@/components/detail-list";
import { Section } from "@/components/section";
import { StageTrack } from "@/components/stage-track";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/modules/applications/components/status-badge";
import { DOCUMENT_STATUS_LABELS, FINANCING_LABELS, isLiveStatus } from "@/modules/applications/labels";
import { DueDate } from "@/modules/tasks/components/due-date";
import { PlannedVisit } from "@/modules/tasks/components/planned-visit";
import { TaskBadge } from "@/modules/tasks/components/task-badge";
import { formatVisit } from "@/modules/tasks/history";
import type { CustomerDetail } from "../workspace";

const PRIORITY_TONES = { urgent: "danger", high: "warning", normal: "neutral" } as const;

/** What is open for this customer, most urgent application first. One line leads, the rest is supporting text. */
export function CustomerAttention({ customer }: { customer: CustomerDetail }) {
  if (customer.attention.length === 0) return null;
  const referenceOf = new Map(customer.applications.map((application) => [application.id, application.reference]));
  return (
    <Section id="attention" title="Needs attention">
      <ul className="divide-y">
        {customer.attention.map(({ applicationId, reasons: [lead, ...more], ...item }) => (
          <AttentionItem
            key={applicationId}
            tone={PRIORITY_TONES[item.priority]}
            title={lead.label}
            next={{ label: item.nextStep, href: item.nextHref }}
            who={item.responsible}
          >
            <p>{lead.text}</p>
            {more.length > 0 && (
              <ul className="mt-1.5 space-y-0.5 text-xs">
                {more.map((reason) => (
                  <li key={`${reason.label}-${reason.text}`}>
                    <span className="font-medium">{reason.label}:</span> {reason.text}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-1.5 font-mono text-xs">{referenceOf.get(applicationId)}</p>
          </AttentionItem>
        ))}
      </ul>
    </Section>
  );
}

const PLAN_LABELS = {
  installed: "Installed",
  finished: "Installation work finished",
  blocked: "Installation blocked",
  planned: "Installation planned",
  late: "Installation planned, day has passed",
  no_date: "Installation has no visit day yet",
  none: "Installation not planned yet",
} as const;

/** When the system goes on the roof and who does it. */
function InstallationPlan({ application }: { application: CustomerDetail["applications"][number] }) {
  const { state, on, from, to, technician, taskId } = application.installation;
  const urgent = state === "blocked" || state === "late";
  const Icon = state === "installed" || state === "finished" ? CalendarCheck : urgent ? CalendarX : CalendarClock;
  const href = taskId ? `/tasks/${taskId}` : `/applications/${application.id}#tasks`;
  const open = isLiveStatus(application.status);
  if (state === "none" && !open) return null;
  return (
    <div className="mx-5 mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border bg-muted px-4 py-3">
      <Icon
        className={cn("size-5 shrink-0", urgent ? "text-warning" : "text-muted-foreground")}
        aria-hidden
      />
      <div className="min-w-0 flex-1 basis-52">
        <p className="font-medium">
          {PLAN_LABELS[state]}
          {on && state !== "no_date" && `: ${on.length === 10 ? formatVisit(on, from, to) : formatDate(on)}`}
        </p>
        <p className="text-muted-foreground">
          {state === "none"
            ? "Add a task of the kind Installation to set the day and the technician."
            : technician
              ? `Technician: ${technician}`
              : state === "installed"
                ? "Recorded by staff as a stage"
                : "No technician yet"}
          {state === "no_date" && on && `. Due ${formatDate(on)}`}
          {state === "finished" && ". The stage is not recorded yet"}
        </p>
      </div>
      {(taskId || open) && (
        <Link href={href} className="link inline-flex min-h-11 items-center md:min-h-0">
          {taskId ? "Open the task" : "Plan the installation"}
        </Link>
      )}
    </div>
  );
}

/** Each application covers one site, so its installation facts are shown with it. */
export function CustomerInstallations({ customer }: { customer: CustomerDetail }) {
  if (customer.applications.length === 0) {
    return (
      <Section id="installations" title="Installations and applications">
        <EmptyState
          icon={FolderOpen}
          title="No application yet"
          action={
            <Button asChild variant="outline">
              <Link href={`/applications/new?customer=${customer.id}`}>Start an application</Link>
            </Button>
          }
        >
          Start one when you have the electricity bill. The site and system details are saved with it.
        </EmptyState>
      </Section>
    );
  }
  return (
    <Section id="installations" title="Installations and applications" note="One application for each site">
      <ul className="divide-y">
        {customer.applications.map((application) => (
          <li key={application.id}>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 pt-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h3 className="font-semibold">
                  {application.capacity_kwp} kWp, {application.site_city}
                </h3>
                <span className="font-mono text-xs text-muted-foreground">{application.reference}</span>
                <StatusBadge status={application.status} />
              </div>
              <Link
                href={`/applications/${application.id}`}
                className="link inline-flex min-h-11 items-center gap-1 md:min-h-0"
              >
                Open application
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
            <div className="px-5 pt-3">
              <StageTrack
                step={application.step}
                total={application.stepCount}
                label={application.scheme_stages.label}
              />
            </div>
            <InstallationPlan application={application} />
            <DetailList
              columns
              items={[
                ["Last progress", formatDate(application.last_progress_at)],
                ["Responsible", application.owner.full_name],
                ["Site address", `${application.site_address}, ${application.site_city} ${application.site_pincode}`],
                ["DISCOM", application.utilities.name],
                [
                  "Consumer number",
                  <span key="c" className="font-mono text-xs">
                    {application.consumer_number}
                  </span>,
                ],
                ["Paid for by", FINANCING_LABELS[application.financing]],
              ]}
            />
          </li>
        ))}
      </ul>
    </Section>
  );
}

const DOCUMENT_TONES = {
  verified: "success",
  pending_review: "warning",
  rejected: "danger",
  superseded: "neutral",
} as const;

export function CustomerDocuments({ customer }: { customer: CustomerDetail }) {
  const referenceOf = new Map(customer.applications.map((application) => [application.id, application.reference]));
  return (
    <Section id="documents" title="Documents" note="Newest first. Replaced files are in each application">
      <DataTable columns={["Document", "Application", "Status", "Uploaded"]}>
        {customer.documents.map((document) => (
          <DataRow key={document.id}>
            <DataCell>
              <RowLink href={`/applications/${document.application_id}/documents?document=${document.id}`}>
                {document.document_types.label}
              </RowLink>
              <span className="block max-w-80 truncate text-xs text-muted-foreground">{document.original_name}</span>
            </DataCell>
            <DataCell className="font-mono text-xs">{referenceOf.get(document.application_id)}</DataCell>
            <DataCell>
              <Badge variant={DOCUMENT_TONES[document.status]}>{DOCUMENT_STATUS_LABELS[document.status]}</Badge>
              {document.rejection_reason && (
                <span className="mt-1 block text-xs text-muted-foreground">{document.rejection_reason}</span>
              )}
            </DataCell>
            <DataCell className="text-muted-foreground">{formatDate(document.uploaded_at)}</DataCell>
            <RowArrow />
          </DataRow>
        ))}
      </DataTable>
    </Section>
  );
}

export function CustomerTasks({ customer, today }: { customer: CustomerDetail; today: string }) {
  const referenceOf = new Map(customer.applications.map((application) => [application.id, application.reference]));
  return (
    <Section id="tasks" title="Open tasks" note="Finished tasks are in the history">
      <DataTable columns={["Task", "Application", "Assigned to", "When", "Status"]}>
        {customer.tasks.map((task) => (
          <DataRow key={task.id}>
            <DataCell>
              <RowLink href={`/applications/${task.application_id}#tasks`}>{task.title}</RowLink>
              {task.progress_note && (
                <span className="block text-xs text-muted-foreground">Last note: {task.progress_note}</span>
              )}
            </DataCell>
            <DataCell className="font-mono text-xs">{referenceOf.get(task.application_id)}</DataCell>
            <DataCell>{task.assignee?.full_name ?? <span className="text-muted-foreground">Nobody</span>}</DataCell>
            <DataCell>
              <DueDate dueOn={task.due_on} status={task.status} today={today} />
              <PlannedVisit task={task} />
            </DataCell>
            <DataCell>
              <TaskBadge status={task.status} />
            </DataCell>
            <RowArrow />
          </DataRow>
        ))}
      </DataTable>
    </Section>
  );
}
