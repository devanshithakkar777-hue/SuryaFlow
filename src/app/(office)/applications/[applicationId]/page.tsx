import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Disclosure } from "@/components/disclosure";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { formatDate, formatReference, todayInIndia } from "@/lib/format";
import { ActivityList } from "@/modules/activity/components/activity-list";
import { listActivity } from "@/modules/activity/queries";
import { DocumentSection } from "@/modules/applications/components/document-section";
import { StageSection } from "@/modules/applications/components/stage-section";
import { StatusBadge } from "@/modules/applications/components/status-badge";
import { StatusForm } from "@/modules/applications/components/status-form";
import { StatusMessage } from "@/modules/applications/components/status-message";
import { FINANCING_LABELS } from "@/modules/applications/labels";
import { documentChecklist } from "@/modules/applications/progress";
import { getApplication, listDocumentTypes } from "@/modules/applications/queries";
import { buildStatusMessage } from "@/modules/applications/status-message";
import { listTeam } from "@/modules/identity/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { ReasonList } from "@/modules/overview/components/reason-list";
import { TaskSection } from "@/modules/tasks/components/task-section";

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
  const isLive = application.status === "open" || application.status === "on_hold";
  const reference = formatReference(application.reference_no);
  const customer = application.customers;
  const nameById = new Map(team.map((person) => [person.id, person.full_name]));
  const people = team.filter((person) => person.is_active).map((person) => ({ value: person.id, label: person.full_name }));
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
    ["DISCOM", application.utilities.name],
    ["Consumer number", <span key="consumer" className="font-mono text-xs">{application.consumer_number}</span>],
    ["Portal application", application.portal_application_no ?? "Not recorded"],
    ["Site", `${application.site_address}, ${application.site_city} ${application.site_pincode}`],
    ["System size", `${application.capacity_kwp} kWp`],
    ["Paid for by", FINANCING_LABELS[application.financing]],
    ["Looked after by", nameById.get(application.owner_id) ?? "Former member"],
    ["Scheme rules", `${application.scheme_versions.schemes.code} version ${application.scheme_versions.version}`],
    ["Last progress", formatDate(application.last_progress_at)],
  ];

  return (
    <>
      <PageHeader
        title={customer.full_name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{reference}</span>
            <StatusBadge status={application.status} />
            {current.label}
          </span>
        }
        actions={
          isLive && (
            <Button asChild variant="outline">
              <Link href={`/applications/${applicationId}/edit`}>Edit details</Link>
            </Button>
          )
        }
      />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-5">
          {application.reasons.length > 0 && (
            <Section id="attention" title="Needs attention">
              <div className="px-4 py-3">
                <ReasonList reasons={application.reasons} />
              </div>
            </Section>
          )}
          <StageSection application={application} canRecordOfficial={member.role !== "office_admin"} today={today} />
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
            canAdd={isLive}
            today={today}
          />
        </div>
        <div className="min-w-0 space-y-5">
          <Section id="customer" title="Customer and site">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b px-4 py-2.5">
              <Link href={`/customers/${customer.id}`} className="font-medium underline underline-offset-2">
                {customer.full_name}
              </Link>
              <a href={`tel:+91${customer.phone}`} className="font-mono text-xs underline underline-offset-2">
                {customer.phone}
              </a>
            </div>
            <dl className="space-y-1.5 px-4 py-3">
              {facts.map(([label, value]) => (
                <div key={label} className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-2">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            {application.status_reason && (
              <p className="border-t px-4 py-2.5">
                <span className="text-muted-foreground">Status reason: </span>
                {application.status_reason}
              </p>
            )}
            <div className="border-t">
              <Disclosure label="Change status">
                <StatusForm key={application.status} applicationId={applicationId} status={application.status} />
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
