import { CalendarCheck, CircleCheck, OctagonAlert, Undo2 } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { formatDateTime, formatReference, todayInIndia } from "@/lib/format";
import { cn } from "@/lib/utils";
import { listDocumentTypes } from "@/modules/applications/queries";
import { getContactPhone } from "@/modules/communications/queries";
import { DocumentUpload } from "@/modules/document-intelligence/components/document-upload";
import { Notice } from "@/modules/field/components/notice";
import { OfficeContact } from "@/modules/field/components/office-contact";
import { SiteActions } from "@/modules/field/components/site-actions";
import { WorkActions } from "@/modules/field/components/work-actions";
import { requireMember } from "@/modules/identity/session";
import { Checklist } from "@/modules/tasks/components/checklist";
import { TaskFacts } from "@/modules/tasks/components/task-facts";
import { TaskFiles } from "@/modules/tasks/components/task-files";
import { TaskHistory } from "@/modules/tasks/components/task-history";
import { formatVisit } from "@/modules/tasks/history";
import { BLOCKER_LABELS, CATEGORY_LABELS, isUnfinished, labelOf, OUTCOME_LABELS } from "@/modules/tasks/labels";
import { getMyTaskSite, getTask } from "@/modules/tasks/queries";

export const metadata: Metadata = { title: "Task" };

export default async function FieldTaskPage({ params }: { params: Promise<{ taskId: string }> }) {
  const member = await requireMember(["field"]);
  const { taskId } = await params;
  const task = z.uuid().safeParse(taskId).success ? await getTask(taskId) : null;
  // Given to someone else, cancelled, or never theirs.
  if (!task || task.status === "cancelled") redirect("/field");

  const open = isUnfinished(task.status);
  const [site, documentTypes, officePhone] = await Promise.all([
    open ? getMyTaskSite(task.id) : null,
    open ? listDocumentTypes({ fieldOnly: true }) : [],
    // Row-level security returns the technician's own company only.
    getContactPhone(),
  ]);
  // The first type is preselected, so a photo type comes before "Other".
  const fileTypes = [...documentTypes].sort((a, b) => Number(a.code === "other") - Number(b.code === "other"));
  // Technicians cannot read other people's names.
  const nameOf = (id: string) => (id === member.id ? "You" : "The office or a colleague");
  const toDo = task.checklist.filter((item) => item.is_required && item.state === "todo").length;
  const hasFile = task.files.some((file) => file.status === "pending_review" || file.status === "verified");
  const missing = [
    ...(toDo > 0 ? [`${toDo} required checklist ${toDo === 1 ? "item" : "items"}`] : []),
    ...(task.evidence_required && !hasFile ? ["A photo or file"] : []),
  ];
  const address = site && `${site.site_address}, ${site.site_city} ${site.site_pincode}`;
  const visit = task.visit_on ? formatVisit(task.visit_on, task.visit_from, task.visit_to) : null;
  return (
    <>
      <PageHeader
        back={open ? { href: "/field", label: "My tasks" } : { href: "/field/history", label: "Finished work" }}
        title={task.title}
        description={<TaskFacts task={task} today={todayInIndia()} />}
      />
      {/* The fixed button covers the last part of an open task. */}
      <div className={cn("space-y-5", open && "pb-24")}>
        {!open && (
          <Notice icon={CircleCheck} tone="success" title={task.review === "waiting" ? "Finished and sent to the office" : "Finished"}>
            <p className="text-muted-foreground">
              {formatDateTime(task.completed_at!)}
              {task.outcome && `. ${labelOf(OUTCOME_LABELS, task.outcome)}`}
            </p>
            {task.completion_note && <p>{task.completion_note}</p>}
          </Notice>
        )}
        {task.status === "blocked" && (
          <Notice
            icon={OctagonAlert}
            tone="danger"
            title={`Stopped${task.blocker ? `: ${labelOf(BLOCKER_LABELS, task.blocker)}` : ""}`}
          >
            <p>{task.progress_note}</p>
            <p className="text-muted-foreground">The office can see this.</p>
          </Notice>
        )}
        {task.review === "returned" && task.status === "open" && (
          <Notice icon={Undo2} tone="warning" title="The office sent this back">
            <p>{task.progress_note}</p>
          </Notice>
        )}
        {site && address && (
          <Section id="site" title="Site" note={formatReference(site.reference_no)}>
            <div className="space-y-4 p-5">
              <div>
                <p className="text-base font-semibold">{site.customer_name}</p>
                <p className="break-words">{address}</p>
                <p className="text-muted-foreground">{site.capacity_kwp} kWp system</p>
              </div>
              {visit && (
                <p className="flex items-center gap-2 font-medium">
                  <CalendarCheck className="size-4 shrink-0 text-primary" aria-hidden />
                  Visit {visit}
                </p>
              )}
              <SiteActions phone={site.customer_phone} address={address} />
            </div>
          </Section>
        )}
        <Section id="instructions" title="What to do" note={labelOf(CATEGORY_LABELS, task.category)}>
          <div className="space-y-2 p-5">
            <p className="break-words whitespace-pre-line">{task.instructions ?? "No extra instructions."}</p>
            {task.category === "inspection" && (
              <p className="text-xs text-muted-foreground">
                Write what you see. Your notes are our own observation, not a DISCOM decision.
              </p>
            )}
          </div>
        </Section>
        <Checklist items={task.checklist} canChange={open} />
        <Section id="photos" title="Photos and files" note={task.evidence_required ? "Needed to finish" : undefined}>
          <div className="space-y-4 p-5">
            <TaskFiles files={task.files} nameOf={nameOf} />
            {open && (
              // The shared upload form, one control below the other and large enough for a thumb. Its button
              // is quiet here, because the page has one main action at the bottom.
              <div className="[&_button]:h-12 [&_button]:w-full [&_button]:border [&_button]:border-border-strong [&_button]:bg-card [&_button]:text-foreground [&_button]:hover:bg-muted [&_form>div]:flex-col [&_form>div]:items-stretch [&_input]:h-12 [&_select]:h-12 [&_select]:w-full">
                <DocumentUpload applicationId={task.application_id} documentTypes={fileTypes} taskId={task.id} />
              </div>
            )}
          </div>
        </Section>
        {open && <WorkActions key={task.status} taskId={task.id} status={task.status} blocker={task.blocker} missing={missing} />}
        <OfficeContact phone={officePhone} contact={site?.office_contact} />
        <TaskHistory events={task.events} nameOf={nameOf} />
      </div>
    </>
  );
}
