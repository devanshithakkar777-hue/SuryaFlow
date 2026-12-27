import { CircleAlert, CircleDot, FolderOpen, Plus, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DataCell, DataRow, DataTable, RowArrow, RowLink } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { SearchForm } from "@/components/search-form";
import { SelectField } from "@/components/select-field";
import { StageTrack } from "@/components/stage-track";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { formatDate, formatReference } from "@/lib/format";
import { listHref, pageParam, param, type SearchParams } from "@/lib/search-params";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/modules/applications/components/status-badge";
import { keysOf, STATUS_LABELS, toOptions } from "@/modules/applications/labels";
import {
  APPLICATION_PAGE_SIZE,
  listApplications,
  listStageOptions,
  SORT_LABELS,
  type ApplicationFilters,
} from "@/modules/applications/queries";
import { FoundCustomers } from "@/modules/applications/components/found-customers";
import { listCustomers } from "@/modules/customers/queries";
import { listOfficeOptions } from "@/modules/identity/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { z } from "zod";

export const metadata: Metadata = { title: "Applications" };

const statusFilter = z.enum(["live", "all", ...keysOf(STATUS_LABELS)]).catch("live");

const documentFilter = z.enum(["any", "complete", "incomplete"]).catch("any");
const sortChoice = z.enum(keysOf(SORT_LABELS)).catch("newest");

export default async function ApplicationsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireMember(OFFICE_ROLES);
  const params = await searchParams;
  const ownerId = z.uuid().or(z.literal("")).catch("").parse(param(params, "owner"));
  const filters = {
    search: param(params, "q"),
    status: statusFilter.parse(param(params, "status")),
    stage: param(params, "stage"),
    ownerId,
    needsAttention: param(params, "attention") === "1",
    documents: documentFilter.parse(param(params, "documents")),
    sort: sortChoice.parse(param(params, "sort")),
    page: pageParam(params),
  } satisfies ApplicationFilters;
  // The header search covers every application, and customers too, because some have no application yet.
  const findsCustomers = filters.search !== "" && filters.status === "all" && filters.page === 1;
  const [{ applications, total }, found, stages, owners] = await Promise.all([
    listApplications(filters),
    findsCustomers ? listCustomers({ search: filters.search, page: 1 }) : null,
    listStageOptions(),
    listOfficeOptions(),
  ]);
  const filtered = Boolean(
    filters.search ||
      filters.stage ||
      filters.ownerId ||
      filters.needsAttention ||
      filters.documents !== "any" ||
      filters.status !== "live",
  );
  return (
    <>
      <PageHeader
        title="Applications"
        description={`${total} ${filtered ? "found" : "active"}`}
        actions={
          <Button asChild>
            <Link href="/applications/new">
              <Plus aria-hidden />
              New application
            </Link>
          </Button>
        }
      />
      {found && found.total > 0 && (
        <div className="mb-6">
          <FoundCustomers customers={found.customers} total={found.total} search={filters.search} />
        </div>
      )}
      <div className="surface overflow-clip">
        <SearchForm
          label="Find an application"
          placeholder="Name, mobile, consumer, SF or portal number"
          value={filters.search}
          clearHref={filtered || filters.sort !== "newest" ? "/applications" : undefined}
        >
          <div className="w-[calc(50%-0.375rem)] sm:w-36">
            <SelectField
              name="status"
              label="Status"
              defaultValue={filters.status}
              options={[
                { value: "live", label: "Open or on hold" },
                { value: "all", label: "All" },
                ...toOptions(STATUS_LABELS),
              ]}
            />
          </div>
          <div className="w-[calc(50%-0.375rem)] sm:w-48">
            <SelectField name="stage" label="Stage" placeholder="Any stage" defaultValue={filters.stage} options={stages} />
          </div>
          <div className="w-[calc(50%-0.375rem)] sm:w-44">
            <SelectField name="owner" label="Responsible" placeholder="Anyone" defaultValue={ownerId} options={owners} />
          </div>
          <div className="w-[calc(50%-0.375rem)] sm:w-44">
            <SelectField
              name="documents"
              label="Documents"
              defaultValue={filters.documents}
              options={[
                { value: "any", label: "Any" },
                { value: "complete", label: "Ready for next stage" },
                { value: "incomplete", label: "Not ready" },
              ]}
            />
          </div>
          <div className="w-[calc(50%-0.375rem)] sm:w-48">
            <SelectField name="sort" label="Sort" defaultValue={filters.sort} options={toOptions(SORT_LABELS)} />
          </div>
          <label className="flex h-11 items-center gap-2 md:h-9">
            <input
              type="checkbox"
              name="attention"
              value="1"
              defaultChecked={filters.needsAttention}
              className="size-4 accent-primary"
            />
            Needs attention
          </label>
        </SearchForm>
        {applications.length === 0 ? (
          <EmptyState icon={FolderOpen} title={filtered ? "No application matches" : "No active applications"}>
            {filtered ? "Change or clear the filters." : "Start one from a customer's page."}
          </EmptyState>
        ) : (
          <DataTable columns={["Application", "Stage", "Documents", "Tasks", "Needs attention", "Last activity", "Responsible"]}>
            {applications.map((application) => (
              <DataRow key={application.id}>
                <DataCell>
                  <RowLink href={`/applications/${application.id}`}>{application.customer_name}</RowLink>
                  <span className="block text-xs text-muted-foreground">
                    <span className="font-mono">{formatReference(application.reference_no)}</span>, {application.site_city},{" "}
                    {application.utility_code}
                  </span>
                  {application.portal_application_no && (
                    <span className="block text-xs text-muted-foreground">
                      Portal <span className="font-mono">{application.portal_application_no}</span>
                    </span>
                  )}
                </DataCell>
                <DataCell>
                  <span className="mb-1.5 block">
                    {application.stage_label}
                    {application.status !== "open" && (
                      <span className="ml-2 align-middle">
                        <StatusBadge status={application.status} />
                      </span>
                    )}
                  </span>
                  {stages.some((stage) => stage.value === application.stage_code) && (
                    <StageTrack
                      bare
                      step={stages.findIndex((stage) => stage.value === application.stage_code) + 1}
                      total={stages.length}
                      label={application.stage_label}
                      className="max-w-44"
                    />
                  )}
                </DataCell>
                <DataCell className="lg:whitespace-nowrap">
                  <span className="text-muted-foreground lg:hidden">Documents: </span>
                  {application.documents_needed === 0
                    ? "None needed"
                    : `${application.documents_ready} of ${application.documents_needed} ready`}
                </DataCell>
                <DataCell>
                  <span className="text-muted-foreground lg:hidden">Tasks: </span>
                  {application.unfinished_tasks} open
                  <TaskProblems blocked={application.blocked_tasks} overdue={application.overdue_tasks} />
                </DataCell>
                <DataCell className={cn(!application.topReason && "hidden")}>
                  {application.topReason && (
                    <Reason tone={application.topReason.tone} label={application.topReason.label} />
                  )}
                </DataCell>
                <DataCell className="text-muted-foreground lg:whitespace-nowrap">
                  <span className="lg:hidden">Last activity </span>
                  {application.last_activity_at ? formatDate(application.last_activity_at) : "None"}
                </DataCell>
                <DataCell className="text-muted-foreground">
                  <span className="lg:hidden">Responsible: </span>
                  {application.owner_name}
                </DataCell>
                <RowArrow />
              </DataRow>
            ))}
          </DataTable>
        )}
        <Pager
          page={filters.page}
          pageSize={APPLICATION_PAGE_SIZE}
          total={total}
          hrefFor={(page) =>
            listHref("/applications", {
              q: filters.search,
              status: filters.status,
              stage: filters.stage,
              owner: ownerId,
              attention: filters.needsAttention ? 1 : "",
              documents: filters.documents === "any" ? "" : filters.documents,
              sort: filters.sort === "newest" ? "" : filters.sort,
              page,
            })
          }
        />
      </div>
    </>
  );
}

function TaskProblems({ blocked, overdue }: { blocked: number; overdue: number }) {
  const parts = [blocked > 0 && `${blocked} blocked`, overdue > 0 && `${overdue} overdue`].filter(Boolean);
  if (parts.length === 0) return null;
  return <span className="whitespace-nowrap text-destructive lg:block lg:text-xs">{` ${parts.join(", ")}`}</span>;
}

const REASON_TONES = {
  danger: { icon: TriangleAlert, tone: "text-destructive" },
  warning: { icon: CircleAlert, tone: "text-warning" },
  neutral: { icon: CircleDot, tone: "text-muted-foreground" },
} as const;

/** The most pressing reason only. The application page has them all. */
function Reason({ tone: name, label }: { tone: keyof typeof REASON_TONES; label: string }) {
  const { icon: Icon, tone } = REASON_TONES[name];
  return (
    <span className="inline-flex items-start gap-1.5 font-medium">
      <Icon className={cn("mt-0.5 size-4 shrink-0", tone)} aria-hidden />
      {label}
    </span>
  );
}
