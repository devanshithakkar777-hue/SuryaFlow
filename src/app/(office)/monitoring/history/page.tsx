import { History, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DataCell, DataRow, DataTable, RowArrow, RowLink } from "@/components/data-table";
import { FilterToolbar } from "@/components/filter-toolbar";
import { LinkTabs } from "@/components/link-tabs";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { SelectField } from "@/components/select-field";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { formatDate, formatReference } from "@/lib/format";
import { listHref, pageParam, param, type SearchParams } from "@/lib/search-params";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { reasonEnd, reasonLength } from "@/modules/monitoring/components/reason-history";
import { HISTORY_PAGE_SIZE, HISTORY_VIEWS, listReasonHistory, type HistoryFilters } from "@/modules/monitoring/queries";
import { CONDITION_CODES, CONDITION_NAMES } from "@/modules/monitoring/rules";

export const metadata: Metadata = { title: "Reasons over time" };
const PATH = "/monitoring/history";

export default async function ReasonHistoryPage({ searchParams }: { searchParams: SearchParams }) {
  await requireMember(OFFICE_ROLES);
  const params = await searchParams;
  const applicationId = z.uuid().safeParse(param(params, "case")).data;
  const filters: HistoryFilters = {
    view: z.enum(HISTORY_VIEWS).catch("all").parse(param(params, "view")),
    reason: z.enum([...CONDITION_CODES, ""]).catch("").parse(param(params, "reason")),
    applicationId,
    page: pageParam(params),
  };
  const { items, total } = await listReasonHistory(filters);
  const query = { view: filters.view, reason: filters.reason, case: applicationId ?? "" };
  if (items.length === 0 && filters.page > 1) redirect(listHref(PATH, query));
  const filtered = Boolean(filters.reason || applicationId);
  const tab = (view: HistoryFilters["view"], label: string) => ({
    href: listHref(PATH, { ...query, view }),
    label,
    active: filters.view === view,
  });
  return (
    <>
      <PageHeader
        back={{ href: "/monitoring", label: "Monitoring" }}
        title="Reasons over time"
        description="When each reason appeared and when it went away"
      />
      <div className="mb-4 flex">
        <LinkTabs label="Reasons to show" tabs={[tab("all", "All"), tab("open", "Still there"), tab("gone", "Gone")]} />
      </div>
      <div className="surface overflow-clip">
        <FilterToolbar action={PATH} label="Filter the reasons">
          <input type="hidden" name="view" value={filters.view} />
          {applicationId && <input type="hidden" name="case" value={applicationId} />}
          <div className="w-full sm:w-56">
            <SelectField
              name="reason"
              label="Reason"
              placeholder="Any reason"
              defaultValue={filters.reason}
              options={CONDITION_CODES.map((value) => ({ value, label: CONDITION_NAMES[value] }))}
            />
          </div>
          <noscript>
            <Button type="submit" variant="outline">
              Show
            </Button>
          </noscript>
          {filtered && (
            <Button asChild variant="ghost">
              <Link href={listHref(PATH, { view: filters.view })}>{applicationId ? "Show every application" : "Clear"}</Link>
            </Button>
          )}
        </FilterToolbar>
        {items.length === 0 ? (
          <EmptyState icon={filtered ? SearchX : History} title={filtered ? "No reason matches" : "No reasons yet"}>
            {filtered ? "Change or clear the filters." : "A reason is listed here from the moment a rule applies to an application."}
          </EmptyState>
        ) : (
          <DataTable columns={["Application", "Reason", "Appeared", "How it ended", "Lasted"]}>
            {items.map((item) => (
              <DataRow key={item.id}>
                <DataCell>
                  <RowLink href={`/applications/${item.application_id}`}>{item.customer_name}</RowLink>
                  <p className="font-mono text-xs text-muted-foreground">{formatReference(item.reference_no)}</p>
                </DataCell>
                <DataCell className="lg:max-w-md">
                  <p>{CONDITION_NAMES[item.kind]}</p>
                  <p className="text-xs break-words text-muted-foreground">{item.detail}</p>
                </DataCell>
                <DataCell className="lg:whitespace-nowrap">
                  <span className="text-muted-foreground lg:hidden">Appeared </span>
                  {formatDate(item.appeared_at)}
                </DataCell>
                <DataCell>{reasonEnd(item)}</DataCell>
                <DataCell className="lg:whitespace-nowrap">
                  <span className="text-muted-foreground lg:hidden">Lasted </span>
                  {reasonLength(item)}
                </DataCell>
                <RowArrow />
              </DataRow>
            ))}
          </DataTable>
        )}
        <Pager page={filters.page} pageSize={HISTORY_PAGE_SIZE} total={total} hrefFor={(page) => listHref(PATH, { ...query, page })} />
      </div>
      <p className="mt-4 max-w-3xl text-xs text-muted-foreground">
        A reason counts from the day its rule began to apply under the limits of that time. It ends when the rule no longer
        applies, which can also mean that the application was put on hold or closed.
      </p>
    </>
  );
}
