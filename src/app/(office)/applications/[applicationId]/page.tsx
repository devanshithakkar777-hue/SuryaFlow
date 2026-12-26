import { CircleAlert, PencilLine, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Avatar } from "@/components/avatar";
import { Disclosure } from "@/components/disclosure";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { formatDate, formatReference, todayInIndia } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ActivityList } from "@/modules/activity/components/activity-list";
import { listActivity } from "@/modules/activity/queries";
import { DocumentSection } from "@/modules/applications/components/document-section";
import { StageSection } from "@/modules/applications/components/stage-section";
import { StatusBadge } from "@/modules/applications/components/status-badge";
import { StatusForm } from "@/modules/applications/components/status-form";
import { StatusMessage } from "@/modules/applications/components/status-message";
import { CLOSURE_EVIDENCE_TYPES, FINANCING_LABELS, isLiveStatus } from "@/modules/applications/labels";
import { documentChecklist } from "@/modules/applications/progress";
import { getApplication, listDocumentTypes } from "@/modules/applications/queries";
import { buildStatusMessage } from "@/modules/applications/status-message";
import { listTeam } from "@/modules/identity/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { ReasonList } from "@/modules/overview/components/reason-list";
import { TaskSection } from "@/modules/tasks/components/task-section";
import { isUnfinished } from "@/modules/tasks/labels";

export const metadata: Metadata = { title: "Application" };

export default async function ApplicationPage({ params }: { params: Promise<{ applicationId: string }> }) {
  const member = await requireMember(OFFICE_ROLES);
  const { applicationId } = await params;
  if (!z.uuid().safeParse(applicationId).success) notFound();
  const [application, activity, team, documentTypes] = await Promise.all([
    getApplication(applicationId),
    listActivity({ applicationId, limit: 50 }),
    listTeam(),
    listDocumentTypes(),
  ]);
  if (!application) notFound();

  const today = todayInIndia();
  const isLive = isLiveStatus(application.status);
  const canRecordOfficial = member.role !== "office_admin";
  const closureProof = application.documents.find((document) => document.id === application.status_evidence_id);
  const closureEvidence = application.documents
    .filter((document) => CLOSURE_EVIDENCE_TYPES.includes(document.document_type) && document.status !== "rejected")
    .map((document) => ({
      value: document.id,
      label: `${document.document_types.label}, ${document.original_name}, ${formatDate(document.uploaded_at)}`,
    }));
  const reference = formatReference(application.reference_no);
  const customer = application.customers;
  const nameById = new Map(team.map((person) => [person.id, person.full_name]));
  const people = team
    .filter((person) => person.is_active)
    .map((person) => ({ value: person.id, label: person.full_name }));
  const checklist = documentChecklist(application);

  const stages = application.scheme_versions.scheme_stages;
  const current = stages.find((stage) => stage.id === application.current_stage_id)!;
  const next = stages.find((stage) => stage.position > current.position && !stage.is_skippable);
  const askFor = checklist.filter((item) => item.fromCustomer && item.neededNow);
  const draft = buildStatusMessage({
    customerName: customer.full_name,
    reference,
    installerName: member.organisationName,
    city: application.site_city,
    status: application.status,
    stage: current.label,
    stageReachedOn: application.events.find((event) => event.to_stage_id === current.id)?.occurred_on ?? null,
    next: next ? { label: next.label, actor: next.actor } : null,
    documentsNeeded: askFor.filter((item) => item.state === "missing").map((item) => item.label),
    documentsToReplace: askFor.filter((item) => item.state === "rejected").map((item) => item.label),
  });

  const facts: [label: string, value: React.ReactNode][] = [
    [
      "Consumer number",
      <span key="consumer" className="font-mono text-xs">
        {application.consumer_number}
      </span>,
    ],
    ["Portal application", application.portal_application_no ?? "Not recorded"],
    ["Site", `${application.site_address}, ${application.site_city} ${application.site_pincode}`],
    ["Paid for by", FINANCING_LABELS[application.financing]],
    ["Scheme rules", `${application.scheme_versions.schemes.code} version ${application.scheme_versions.version}`],
  ];
  const highlights: [label: string, value: string][] = [
    ["System size", `${application.capacity_kwp} kWp`],
    ["DISCOM", application.utilities.name],
    ["Looked after by", nameById.get(application.owner_id) ?? "Former member"],
    ["Last progress", formatDate(application.last_progress_at)],
  ];
  const step = stages.indexOf(current) + 1;

  return (
    <>
      <PageHeader
        back={{ href: "/applications", label: "Applications" }}
        title={customer.full_name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{reference}</span>
            <StatusBadge status={application.status} />
          </span>
        }
        actions={
          isLive && (
            <Button asChild variant="outline">
              <Link href={`/applications/${applicationId}/edit`}>
                <PencilLine aria-hidden />
                Edit details
              </Link>
            </Button>
          )
        }
      />
      <div className="surface mb-6 overflow-clip">
        <div className="px-5 py-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <p className="text-base font-semibold">{current.label}</p>
            <p className="text-xs text-muted-foreground">
              Stage {step} of {stages.length}
              {next && <>, next: {next.label}</>}
            </p>
          </div>
          <div className="mt-3 flex gap-1" aria-hidden>
            {stages.map((stage, index) => (
              <span
                key={stage.id}
                className={cn(
                  "h-1.5 flex-1 rounded-full",
                  index + 1 < step ? "bg-chart-1" : index + 1 === step ? "bg-solar" : "bg-secondary",
                )}
              />
            ))}
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-t bg-muted/50 px-5 py-4 lg:grid-cols-4">
          {highlights.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-6">
          {application.reasons.length > 0 && (
            <section
              aria-labelledby="attention"
              className="rounded-xl border border-solar/60 bg-card px-5 py-4 shadow-card"
            >
              <h2 id="attention" className="mb-3 flex items-center gap-2">
                <CircleAlert className="size-4 text-warning" aria-hidden />
                Needs attention
              </h2>
              <ReasonList reasons={application.reasons} />
            </section>
          )}
          <StageSection application={application} canRecordOfficial={canRecordOfficial} today={today} />
          <DocumentSection
            applicationId={applicationId}
            documents={application.documents}
            checklist={checklist}
            documentTypes={documentTypes}
            canUpload={isLive}
          />
          <TaskSection
            applicationId={applicationId}
            tasks={application.tasks}
            people={people}
            nameById={nameById}
            canChange={isLive}
            today={today}
          />
        </div>
        <div className="min-w-0 space-y-6">
          <Section id="customer" title="Customer and site">
            <div className="flex items-center gap-3 border-b px-5 py-4">
              <Avatar name={customer.full_name} className="size-10" />
              <Link href={`/customers/${customer.id}`} className="link min-w-0 flex-1">
                {customer.full_name}
              </Link>
              <Button asChild variant="outline" size="sm">
                <a href={`tel:+91${customer.phone}`}>
                  <Phone aria-hidden />
                  <span className="font-mono text-xs">{customer.phone}</span>
                </a>
              </Button>
            </div>
            <dl className="space-y-3 px-5 py-4">
              {facts.map(([label, value]) => (
                <div key={label} className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-2">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            {application.status_reason && (
              <p className="border-t px-5 py-3">
                <span className="text-muted-foreground">Status reason: </span>
                {application.status_reason}
              </p>
            )}
            {application.status === "closed_by_authority" && (
              <p className="border-t px-5 py-3">
                <span className="text-muted-foreground">Evidence: </span>
                {closureProof ? (
                  <Link href={`/applications/${applicationId}/documents?document=${closureProof.id}`} className="link">
                    {closureProof.original_name}
                  </Link>
                ) : (
                  "none attached. It was closed before evidence was required."
                )}
              </p>
            )}
            <div className="border-t">
              <Disclosure label="Change status">
                <StatusForm
                  applicationId={applicationId}
                  status={application.status}
                  canRecordOfficial={canRecordOfficial}
                  evidence={closureEvidence}
                  unfinishedTasks={application.tasks.filter((task) => isUnfinished(task.status)).length}
                />
              </Disclosure>
            </div>
          </Section>
          <Section id="update" title="Update for the customer">
            {/* A new draft replaces the text when the recorded facts change. */}
            <StatusMessage key={draft} draft={draft} />
          </Section>
          <Section id="history" title="History" note="Cannot be edited">
            <ActivityList items={activity} showApplication={false} />
          </Section>
        </div>
      </div>
    </>
  );
}
