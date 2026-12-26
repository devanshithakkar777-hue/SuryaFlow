import type { Metadata } from "next";
import Link from "next/link";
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
        actions={
          <Button asChild>
            <Link href="/applications/new">New application</Link>
          </Button>
        }
      />
      <div className="rounded-md border bg-card">
        <SearchForm
          label="Find an application"
          placeholder="Name, mobile, consumer number or SF number"
          value={filters.search}
        >
          <div className="w-full sm:w-36">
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
          <div className="w-full sm:w-48">
            <SelectField name="stage" label="Stage" placeholder="Any stage" defaultValue={filters.stage} options={stages} />
          </div>
          <div className="w-full sm:w-44">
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
          <EmptyState title={filtered ? "No application matches" : "No live applications"}>
            {filtered ? "Change or clear the filters." : "Start one from a customer's page."}
          </EmptyState>
        ) : (
          <table className="block w-full text-left md:table">
            <thead className="hidden text-xs text-muted-foreground md:table-header-group">
              <tr className="border-b">
                <th scope="col" className="px-4 py-2 font-medium">Application</th>
                <th scope="col" className="px-3 py-2 font-medium">Stage</th>
                <th scope="col" className="px-3 py-2 font-medium">Status</th>
                <th scope="col" className="px-3 py-2 font-medium">Last progress</th>
                <th scope="col" className="px-4 py-2 font-medium">Owner</th>
              </tr>
            </thead>
            <tbody className="block divide-y md:table-row-group">
              {applications.map((application) => (
                <tr key={application.id} className="block space-y-1 px-4 py-3 md:table-row md:space-y-0">
                  <td className="block md:table-cell md:px-4 md:py-2.5">
                    <Link
                      href={`/applications/${application.id}`}
                      className="block font-medium underline-offset-2 hover:underline"
                    >
                      {application.customer_name}
                    </Link>
                    <span className="text-xs text-muted-foreground">
                      <span className="font-mono">{formatReference(application.reference_no)}</span>,{" "}
                      {application.site_city}, {application.utility_code}
                    </span>
                  </td>
                  <td className="block md:table-cell md:px-3 md:py-2.5">{application.stage_label}</td>
                  <td className="block space-x-1.5 md:table-cell md:px-3 md:py-2.5">
                    <StatusBadge status={application.status} />
                    {application.needs_attention && <Badge variant="danger">Needs attention</Badge>}
                  </td>
                  <td className="block text-muted-foreground md:table-cell md:px-3 md:py-2.5">
                    <span className="md:hidden">Last progress </span>
                    {formatDate(application.last_progress_at)}
                  </td>
                  <td className="block text-muted-foreground md:table-cell md:px-4 md:py-2.5 md:text-foreground">
                    <span className="md:hidden">Owner: </span>
                    {application.owner_name}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
