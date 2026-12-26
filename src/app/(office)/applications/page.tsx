import { FolderOpen, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DataCell, DataRow, DataTable, RowArrow, RowLink } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { SearchForm } from "@/components/search-form";
import { SelectField } from "@/components/select-field";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate, formatReference } from "@/lib/format";
import { listHref, pageParam, param, type SearchParams } from "@/lib/search-params";
import { StatusBadge } from "@/modules/applications/components/status-badge";
import { keysOf, STATUS_LABELS, toOptions } from "@/modules/applications/labels";
import {
  APPLICATION_PAGE_SIZE,
  listApplications,
  listStageOptions,
  type ApplicationFilters,
} from "@/modules/applications/queries";
import { listOfficeOptions } from "@/modules/identity/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { z } from "zod";

export const metadata: Metadata = { title: "Applications" };

const statusFilter = z.enum(["live", "all", ...keysOf(STATUS_LABELS)]).catch("live");

export default async function ApplicationsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireMember(OFFICE_ROLES);
  const params = await searchParams;
  const ownerId = z.uuid().or(z.literal("")).catch("").parse(param(params, "owner"));
  const filters: ApplicationFilters = {
    search: param(params, "q"),
    status: statusFilter.parse(param(params, "status")),
    stage: param(params, "stage"),
    ownerId,
    needsAttention: param(params, "attention") === "1",
    page: pageParam(params),
  };
  const [{ applications, total }, stages, owners] = await Promise.all([
    listApplications(filters),
    listStageOptions(),
    listOfficeOptions(),
  ]);
  const filtered = Boolean(
    filters.search || filters.stage || filters.ownerId || filters.needsAttention || filters.status !== "live",
  );
  return (
    <>
      <PageHeader
        title="Applications"
        description={`${total} ${filtered ? "found" : "live"}`}
        actions={
          <Button asChild>
            <Link href="/applications/new">
              <Plus aria-hidden />
              New application
            </Link>
          </Button>
        }
      />
      <div className="surface overflow-clip">
        <SearchForm
          label="Find an application"
          placeholder="Name, mobile, consumer number or SF number"
          value={filters.search}
          clearHref={filtered ? "/applications" : undefined}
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
            <SelectField name="owner" label="Owner" placeholder="Anyone" defaultValue={ownerId} options={owners} />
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
          <EmptyState icon={FolderOpen} title={filtered ? "No application matches" : "No live applications"}>
            {filtered ? "Change or clear the filters." : "Start one from a customer's page."}
          </EmptyState>
        ) : (
          <DataTable columns={["Application", "Stage", "Status", "Last progress", "Owner"]}>
            {applications.map((application) => (
              <DataRow key={application.id}>
                <DataCell>
                  <RowLink href={`/applications/${application.id}`}>{application.customer_name}</RowLink>
                  <span className="block text-xs text-muted-foreground">
                    <span className="font-mono">{formatReference(application.reference_no)}</span>, {application.site_city},{" "}
                    {application.utility_code}
                  </span>
                </DataCell>
                <DataCell>{application.stage_label}</DataCell>
                <DataCell>
                  <span className="flex flex-wrap gap-1.5">
                    <StatusBadge status={application.status} />
                    {application.needs_attention && <Badge variant="danger">Needs attention</Badge>}
                  </span>
                </DataCell>
                <DataCell className="text-muted-foreground md:whitespace-nowrap">
                  <span className="md:hidden">Last progress </span>
                  {formatDate(application.last_progress_at)}
                </DataCell>
                <DataCell className="text-muted-foreground">
                  <span className="md:hidden">Owner: </span>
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
              page,
            })
          }
        />
      </div>
    </>
  );
}
