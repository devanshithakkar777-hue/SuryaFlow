import { PencilLine, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Avatar } from "@/components/avatar";
import { DetailList } from "@/components/detail-list";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { formatReference, todayInIndia } from "@/lib/format";
import { param, type SearchParams } from "@/lib/search-params";
import { ActivityList } from "@/modules/activity/components/activity-list";
import { listActivity } from "@/modules/activity/queries";
import { CaseNav } from "@/modules/applications/components/case-nav";
import { CaseOverview } from "@/modules/applications/components/case-overview";
import { CaseSummaryBar } from "@/modules/applications/components/case-summary-bar";
import { DocumentSection } from "@/modules/applications/components/document-section";
import { EquipmentSection } from "@/modules/applications/components/equipment-section";
import { NoteSection } from "@/modules/applications/components/note-section";
import { StageSection } from "@/modules/applications/components/stage-section";
import { StatusBadge } from "@/modules/applications/components/status-badge";
import { StatusSection } from "@/modules/applications/components/status-section";
import { FINANCING_LABELS, isLiveStatus } from "@/modules/applications/labels";
import { documentChecklist } from "@/modules/applications/progress";
import { getApplication, listDocumentTypes } from "@/modules/applications/queries";
import { caseReadiness } from "@/modules/applications/readiness";
import { CustomerMessages } from "@/modules/communications/components/customer-messages";
import { listTeam } from "@/modules/identity/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { EscalationSection } from "@/modules/monitoring/components/escalation-section";
import { LoanSection } from "@/modules/monitoring/components/loan-section";
import { ReasonHistory } from "@/modules/monitoring/components/reason-history";
import { TaskSection } from "@/modules/tasks/components/task-section";
import { isUnfinished } from "@/modules/tasks/labels";

const HISTORY_SIZE = 50;

export const metadata: Metadata = { title: "Application" };

export default async function ApplicationPage({
  params,
  searchParams,
}: {
  params: Promise<{ applicationId: string }>;
  searchParams: SearchParams;
}) {
  const member = await requireMember(OFFICE_ROLES);
  const { applicationId } = await params;
  if (!z.uuid().safeParse(applicationId).success) notFound();
  const historyLimit = param(await searchParams, "history") === "all" ? 500 : HISTORY_SIZE;
  const [application, activity, team, documentTypes] = await Promise.all([
    getApplication(applicationId),
    listActivity({ applicationId, limit: historyLimit }),
    listTeam(),
    listDocumentTypes(),
  ]);
  if (!application) notFound();

  const today = todayInIndia();
  const isLive = isLiveStatus(application.status);
  const canRecordOfficial = member.role !== "office_admin";
  const reference = formatReference(application.reference_no);
  const customer = application.customers;
  const nameById = new Map(team.map((person) => [person.id, person.full_name]));
  const people = team
    .filter((person) => person.is_active)
    .map((person) => ({ value: person.id, label: person.full_name }));
  const checklist = documentChecklist(application);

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
  const parts = [
    { id: "stages", label: "Progress" },
    ...(application.financing === "loan" ? [{ id: "loan", label: "Loan" }] : []),
    { id: "documents", label: "Documents", count: application.documents.length },
    { id: "tasks", label: "Tasks", count: application.tasks.filter((task) => isUnfinished(task.status)).length },
    { id: "equipment", label: "Equipment", count: application.equipment.length },
    { id: "customer", label: "Customer" },
    { id: "status", label: "Status" },
    { id: "escalation", label: "Escalation" },
    { id: "notes", label: "Notes", count: application.notes.length },
    { id: "messages", label: "Messages" },
    { id: "history", label: "History" },
  ];

  return (
    <>
      <PageHeader
        back={{ href: "/applications", label: "Applications" }}
        title={customer.full_name}
        leading={<Avatar name={customer.full_name} className="size-11" />}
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
      <CaseSummaryBar application={application} ownerName={nameById.get(application.owner_id) ?? "Former member"} />
      <CaseOverview readiness={caseReadiness({ application, checklist, team, today })} />
      <CaseNav items={parts} />
      <div className="grid items-start gap-6 [&_h2]:scroll-mt-36 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-6">
          <StageSection application={application} canRecordOfficial={canRecordOfficial} today={today} />
          <LoanSection
            applicationId={applicationId}
            financing={application.financing}
            canRecord={isLive && canRecordOfficial}
            today={today}
          />
          <DocumentSection
            applicationId={applicationId}
            documents={application.documents}
            checklist={checklist}
            documentTypes={documentTypes}
            canUpload={isLive}
            canReplaceVerified={canRecordOfficial}
          />
          <TaskSection
            applicationId={applicationId}
            tasks={application.tasks}
            people={people}
            nameById={nameById}
            canChange={isLive}
            today={today}
          />
          <EquipmentSection applicationId={applicationId} equipment={application.equipment} canChange={isLive} />
        </div>
        <div className="min-w-0 space-y-6">
          <Section id="customer" title="Customer and site">
            <div className="flex items-center gap-3 border-b px-5 py-4">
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
            <DetailList items={facts} />
          </Section>
          <StatusSection application={application} canRecordOfficial={canRecordOfficial} nameById={nameById} />
          <EscalationSection applicationId={applicationId} canChange={isLive} />
          <Section id="notes" title="Internal notes">
            <NoteSection applicationId={applicationId} notes={application.notes} />
          </Section>
          <CustomerMessages customerId={customer.id} customerName={customer.full_name} applicationId={applicationId} />
          <ReasonHistory applicationId={applicationId} />
          <Section id="history" title="History" note="Cannot be edited">
            <ActivityList items={activity} showApplication={false} />
            {activity.length === HISTORY_SIZE && historyLimit === HISTORY_SIZE && (
              <p className="border-t px-5 py-3">
                <Link href={`/applications/${applicationId}?history=all#history`} className="link">
                  Show older entries
                </Link>
              </p>
            )}
          </Section>
        </div>
      </div>
    </>
  );
}
