import { ArrowLeft, MapPin, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatReference, todayInIndia } from "@/lib/format";
import { listDocumentTypes } from "@/modules/applications/queries";
import { DocumentUpload } from "@/modules/document-intelligence/components/document-upload";
import { requireMember } from "@/modules/identity/session";
import { DueDate } from "@/modules/tasks/components/due-date";
import { TaskBadge } from "@/modules/tasks/components/task-badge";
import { TaskStatusForm } from "@/modules/tasks/components/task-status-form";
import { listMyFieldTasks, listMyTaskFiles } from "@/modules/tasks/queries";

export const metadata: Metadata = { title: "Task" };

export default async function FieldTaskPage({ params }: { params: Promise<{ taskId: string }> }) {
  const member = await requireMember(["field"]);
  const { taskId } = await params;
  const task = (await listMyFieldTasks(member.id)).find((candidate) => candidate.id === taskId);
  // Finished, reassigned or never theirs. After marking a task done this returns to the list.
  if (!task) redirect("/field");

  const [documentTypes, files] = await Promise.all([
    listDocumentTypes({ fieldOnly: true }),
    listMyTaskFiles(task.id, member.id),
  ]);
  const { site } = task;
  const address = `${site.site_address}, ${site.site_city} ${site.site_pincode}`;
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  return (
    <>
      <Link href="/field" className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-primary">
        <ArrowLeft className="size-4" aria-hidden />
        My tasks
      </Link>
      <PageHeader
        title={task.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <TaskBadge status={task.status} />
            <DueDate dueOn={task.due_on} status={task.status} today={todayInIndia()} />
          </span>
        }
      />
      <div className="space-y-5">
        {(task.instructions || task.progress_note) && (
          <Section id="instructions" title="What to do">
            <div className="space-y-2 p-4">
              {task.instructions && <p className="whitespace-pre-line">{task.instructions}</p>}
              {task.progress_note && (
                <p className="border-l-2 pl-2 text-muted-foreground">Last note: {task.progress_note}</p>
              )}
            </div>
          </Section>
        )}
        <Section id="site" title="Site" note={formatReference(site.reference_no)}>
          <div className="space-y-3 p-4">
            <div>
              <p className="font-medium">{site.customer_name}</p>
              <p>{address}</p>
              <p className="text-muted-foreground">{site.capacity_kwp} kWp system</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Button asChild variant="outline" className="h-11">
                <a href={`tel:+91${site.customer_phone}`}>
                  <Phone aria-hidden />
                  Call customer
                </a>
              </Button>
              <Button asChild variant="outline" className="h-11">
                <a href={map} target="_blank" rel="noreferrer">
                  <MapPin aria-hidden />
                  Open map
                </a>
              </Button>
            </div>
          </div>
        </Section>
        <Section id="photos" title="Photos and files">
          <div className="space-y-4 p-4">
            {files.length > 0 && (
              <ul className="space-y-1">
                {files.map((file) => (
                  <li key={file.id}>
                    {file.document_types.label}
                    <span className="block text-xs text-muted-foreground">
                      {file.original_name}, sent {formatDateTime(file.uploaded_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <DocumentUpload applicationId={task.application_id} documentTypes={documentTypes} taskId={task.id} />
          </div>
        </Section>
        <Section id="update" title="Update this task">
          <div className="p-4">
            <TaskStatusForm key={task.status} taskId={task.id} status={task.status} isOffice={false} />
          </div>
        </Section>
      </div>
    </>
  );
}
