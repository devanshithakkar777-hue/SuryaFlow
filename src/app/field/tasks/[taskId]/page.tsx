import { CircleCheck, MapPin, Phone } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatReference, todayInIndia } from "@/lib/format";
import { listDocumentTypes } from "@/modules/applications/queries";
import { DocumentUpload } from "@/modules/document-intelligence/components/document-upload";
import { WorkActions } from "@/modules/field/components/work-actions";
import { requireMember } from "@/modules/identity/session";
import { Checklist } from "@/modules/tasks/components/checklist";
import { TaskFacts } from "@/modules/tasks/components/task-facts";
import { TaskFiles } from "@/modules/tasks/components/task-files";
import { TaskHistory } from "@/modules/tasks/components/task-history";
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
  const [site, documentTypes] = await Promise.all([
    open ? getMyTaskSite(task.id) : null,
    open ? listDocumentTypes({ fieldOnly: true }) : [],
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
  // Starting comes before the checklist and photos, finishing after them.
  const started = task.status === "in_progress";
  const update = (
    <Section id="update" title="Your update">
      <WorkActions key={task.status} taskId={task.id} status={task.status} blocker={task.blocker} missing={missing} />
    </Section>
  );
  return (
    <>
      <PageHeader
        back={open ? { href: "/field", label: "My tasks" } : { href: "/field/history", label: "Finished work" }}
        title={task.title}
        description={<TaskFacts task={task} today={todayInIndia()} />}
      />
      <div className="space-y-5">
        {!open && (
          <div role="status" className="surface flex items-start gap-3 p-5">
            <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
            <div className="space-y-1">
              <p className="font-medium">
                {task.review === "waiting" ? "Finished and sent to the office" : "Finished"}
              </p>
              <p className="text-muted-foreground">
                {formatDateTime(task.completed_at!)}
                {task.outcome && `. ${labelOf(OUTCOME_LABELS, task.outcome)}`}
              </p>
              {task.completion_note && <p className="break-words">{task.completion_note}</p>}
            </div>
          </div>
        )}
        {task.status === "blocked" && (
          <div className="surface border-destructive/40 p-5">
            <p className="font-medium text-destructive">
              Stopped{task.blocker && `: ${labelOf(BLOCKER_LABELS, task.blocker)}`}
            </p>
            <p className="break-words">{task.progress_note}</p>
            <p className="text-xs text-muted-foreground">The office can see this.</p>
          </div>
        )}
        {task.review === "returned" && task.status === "open" && (
          <div className="surface border-solar p-5">
            <p className="font-medium">The office sent this back</p>
            <p className="break-words">{task.progress_note}</p>
          </div>
        )}
        <Section id="instructions" title="What to do" note={labelOf(CATEGORY_LABELS, task.category)}>
          <div className="space-y-2 p-5">
            <p className="whitespace-pre-line">{task.instructions ?? "No extra instructions."}</p>
            {task.category === "inspection" && (
              <p className="text-xs text-muted-foreground">
                Write what you see. Your notes are our own observation, not a DISCOM decision.
              </p>
            )}
          </div>
        </Section>
        {site && address && (
          <Section id="site" title="Site" note={formatReference(site.reference_no)}>
            <div className="space-y-3 p-5">
              <div>
                <p className="text-base font-semibold">{site.customer_name}</p>
                <p>{address}</p>
                <p className="text-muted-foreground">{site.capacity_kwp} kWp system</p>
                <p className="text-muted-foreground">Office contact: {site.office_contact}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Button asChild variant="outline" className="h-12">
                  <a href={`tel:+91${site.customer_phone}`}>
                    <Phone aria-hidden />
                    Call customer
                  </a>
                </Button>
                <Button asChild variant="outline" className="h-12">
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MapPin aria-hidden />
                    Open map
                  </a>
                </Button>
              </div>
            </div>
          </Section>
        )}
        {open && !started && update}
        <Checklist items={task.checklist} canChange={open} />
        <Section id="photos" title="Photos and files" note={task.evidence_required ? "Needed to finish" : undefined}>
          <div className="space-y-4 p-5">
            <TaskFiles files={task.files} nameOf={nameOf} />
            {open && (
              // The shared upload form, with controls large enough for a thumb.
              <div className="[&_button]:h-11 [&_input]:h-11 [&_select]:h-11">
                <DocumentUpload applicationId={task.application_id} documentTypes={fileTypes} taskId={task.id} />
              </div>
            )}
          </div>
        </Section>
        {open && started && update}
        <TaskHistory events={task.events} nameOf={nameOf} />
      </div>
    </>
  );
}
