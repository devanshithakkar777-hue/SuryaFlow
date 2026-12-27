import { UserPlus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { Avatar } from "@/components/avatar";
import { DataCell, DataRow, DataTable, RowArrow, RowLink, type Column } from "@/components/data-table";
import { LinkTabs } from "@/components/link-tabs";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { SearchForm } from "@/components/search-form";
import { SelectField } from "@/components/select-field";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate, formatReference } from "@/lib/format";
import { listHref, pageParam, param, type SearchParams } from "@/lib/search-params";
import { createClient } from "@/lib/supabase/server";
import { keysOf, STATUS_LABELS } from "@/modules/applications/labels";
import {
  CUSTOMER_PAGE_SIZE,
  CUSTOMER_SORTS,
  CUSTOMER_VIEWS,
  countCustomerViews,
  listCustomerRows,
  listTowns,
  type CustomerRow,
} from "@/modules/customers/workspace";
import { listTeam } from "@/modules/identity/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Customers" };

const viewFilter = z.enum(Object.keys(CUSTOMER_VIEWS) as [keyof typeof CUSTOMER_VIEWS]).catch("all");
const sortFilter = z.enum(Object.keys(CUSTOMER_SORTS) as [keyof typeof CUSTOMER_SORTS]).catch("name");

export default async function CustomersPage({ searchParams }: { searchParams: SearchParams }) {
  await requireMember(OFFICE_ROLES);
  const params = await searchParams;
  const search = param(params, "q");
  const view = viewFilter.parse(param(params, "show"));
  const town = param(params, "town");
  const ownerId = z.uuid().or(z.literal("")).catch("").parse(param(params, "owner"));
  const sort = sortFilter.parse(param(params, "sort"));
  const page = pageParam(params);
  const db = await createClient();
  const [{ customers, total }, counts, towns, team] = await Promise.all([
    listCustomerRows(db, { search, view, town, ownerId, sort, page }),
    countCustomerViews(db),
    listTowns(db),
    listTeam(),
  ]);
  const filtered = Boolean(search || town || ownerId || view !== "all");
  const current = {
    q: search,
    show: view === "all" ? "" : view,
    town,
    owner: ownerId,
    sort: sort === "name" ? "" : sort,
  };
  const sortable = (label: string, key: "name" | "added"): Column => {
    const direction = sort === key ? "ascending" : sort === `-${key}` ? "descending" : "none";
    const next = direction === "ascending" ? `-${key}` : key;
    return { label, sort: { href: listHref("/customers", { ...current, sort: next }), direction } };
  };
  return (
    <>
      <PageHeader
        title="Customers"
        description={`${total} ${total === 1 ? "customer" : "customers"}${filtered ? " found" : ""}`}
        actions={
          <Button asChild>
            <Link href="/customers/new">
              <UserPlus aria-hidden />
              Add customer
            </Link>
          </Button>
        }
      />
      <div className="mb-4 flex">
        <LinkTabs
          label="Customer views"
          tabs={keysOf(CUSTOMER_VIEWS).map((key) => ({
            label: CUSTOMER_VIEWS[key],
            count: counts[key],
            href: listHref("/customers", { ...current, show: key === "all" ? "" : key }),
            active: key === view,
          }))}
        />
      </div>
      <div className="surface overflow-clip">
        <SearchForm
          label="Find a customer"
          placeholder="Name, mobile number or email"
          value={search}
          clearHref={filtered ? listHref("/customers", { sort: current.sort }) : undefined}
        >
          {current.sort && <input type="hidden" name="sort" value={current.sort} />}
          {current.show && <input type="hidden" name="show" value={current.show} />}
          <div className="w-[calc(50%-0.375rem)] sm:w-40">
            <SelectField
              name="town"
              label="Town"
              placeholder="Any town"
              defaultValue={town}
              options={towns.map((name) => ({ value: name, label: name }))}
            />
          </div>
          <div className="w-[calc(50%-0.375rem)] sm:w-44">
            <SelectField
              name="owner"
              label="Responsible"
              placeholder="Anyone"
              defaultValue={ownerId}
              options={team
                .filter((person) => person.role !== "field")
                .map((person) => ({ value: person.id, label: person.full_name }))}
            />
          </div>
        </SearchForm>
        {customers.length === 0 ? (
          <EmptyState icon={Users} title={filtered ? "No customer matches" : "No customers yet"}>
            {filtered ? "Check the spelling, or change the filters." : "Add a customer to start their application."}
          </EmptyState>
        ) : (
          <DataTable
            columns={[
              sortable("Customer", "name"),
              "Contact",
              "Town",
              "Applications",
              "Last progress",
              sortable("Added", "added"),
            ]}
          >
            {customers.map((customer) => (
              <DataRow key={customer.id}>
                <DataCell>
                  <span className="flex items-center gap-3">
                    <Avatar name={customer.full_name} />
                    <RowLink href={`/customers/${customer.id}`}>{customer.full_name}</RowLink>
                  </span>
                </DataCell>
                <DataCell>
                  {/* Above the row's own link, so a tap on the number calls. */}
                  <a
                    href={`tel:+91${customer.phone}`}
                    aria-label={`Call ${customer.full_name} on ${customer.phone}`}
                    className="focus-ring relative z-10 inline-flex min-h-11 items-center rounded-sm font-mono text-xs underline decoration-border-strong underline-offset-2 hover:text-primary lg:min-h-0"
                  >
                    {customer.phone}
                  </a>
                  {customer.email && (
                    <span className="block max-w-52 truncate text-xs text-muted-foreground">{customer.email}</span>
                  )}
                </DataCell>
                <DataCell className="text-muted-foreground">
                  {customer.towns.join(", ") || <span className="max-lg:hidden">No site yet</span>}
                </DataCell>
                <DataCell>
                  <WorkSummary customer={customer} />
                </DataCell>
                <DataCell className="whitespace-nowrap text-muted-foreground">
                  {customer.lastProgressAt ? (
                    <>
                      <span className="lg:hidden">Last progress </span>
                      {formatDate(customer.lastProgressAt)}
                    </>
                  ) : (
                    <span className="max-lg:hidden">None yet</span>
                  )}
                </DataCell>
                <DataCell className="whitespace-nowrap text-muted-foreground max-lg:hidden">
                  {formatDate(customer.created_at)}
                </DataCell>
                <RowArrow />
              </DataRow>
            ))}
          </DataTable>
        )}
        <Pager
          page={page}
          pageSize={CUSTOMER_PAGE_SIZE}
          total={total}
          hrefFor={(target) => listHref("/customers", { ...current, page: target })}
        />
      </div>
    </>
  );
}

/** One application is named with its stage. Several are counted. */
function WorkSummary({ customer }: { customer: CustomerRow }) {
  const { cases, live, attention, blocked } = customer;
  if (cases.length === 0) return <span className="text-muted-foreground">No application yet</span>;
  const only = live.length === 1 ? live[0] : cases.length === 1 ? cases[0] : null;
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {only ? (
        <span>
          {only.status === "open" ? only.stage_label : `${STATUS_LABELS[only.status]}, ${only.stage_label}`}{" "}
          <span className="font-mono text-xs text-muted-foreground">{formatReference(only.reference_no)}</span>
        </span>
      ) : (
        <span>{live.length} active</span>
      )}
      {cases.length > 1 && <span className="text-xs text-muted-foreground">{cases.length} in total</span>}
      {blocked > 0 && <Badge variant="danger">{blocked === 1 ? "Blocked" : `${blocked} blocked`}</Badge>}
      {blocked === 0 && attention > 0 && (
        <Badge variant="warning">
          {attention === 1 ? "Needs attention" : `${attention} need attention`}
        </Badge>
      )}
    </span>
  );
}
