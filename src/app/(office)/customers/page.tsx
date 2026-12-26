import { UserPlus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { DataCell, DataRow, DataTable, RowArrow, RowLink } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { SearchForm } from "@/components/search-form";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { listHref, pageParam, param, type SearchParams } from "@/lib/search-params";
import { CUSTOMER_PAGE_SIZE, listCustomers } from "@/modules/customers/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: { searchParams: SearchParams }) {
  await requireMember(OFFICE_ROLES);
  const params = await searchParams;
  const search = param(params, "q");
  const page = pageParam(params);
  const { customers, total } = await listCustomers({ search, page });
  return (
    <>
      <PageHeader
        title="Customers"
        description={`${total} ${total === 1 ? "customer" : "customers"}${search ? " found" : ""}`}
        actions={
          <Button asChild>
            <Link href="/customers/new">
              <UserPlus aria-hidden />
              Add customer
            </Link>
          </Button>
        }
      />
      <div className="surface overflow-clip">
        <SearchForm label="Find a customer" placeholder="Name, mobile number or email" value={search} clearHref={search ? "/customers" : undefined} />
        {customers.length === 0 ? (
          <EmptyState icon={Users} title={search ? "No customer matches" : "No customers yet"}>
            {search ? "Check the spelling, or search by mobile number." : "Add a customer to start their application."}
          </EmptyState>
        ) : (
          <DataTable columns={["Customer", "Mobile", "Email", "Applications"]}>
            {customers.map((customer) => (
              <DataRow key={customer.id}>
                <DataCell>
                  <span className="flex items-center gap-3">
                    <Avatar name={customer.full_name} />
                    <RowLink href={`/customers/${customer.id}`}>{customer.full_name}</RowLink>
                  </span>
                </DataCell>
                <DataCell className="font-mono text-xs">{customer.phone}</DataCell>
                <DataCell className="truncate text-muted-foreground">
                  {customer.email ?? <span className="max-md:hidden">Not recorded</span>}
                </DataCell>
                <DataCell>
                  {customer.application_count === 0 ? (
                    <span className="text-muted-foreground">None yet</span>
                  ) : (
                    <Badge variant={customer.live_count > 0 ? "success" : "neutral"}>
                      {customer.live_count} live of {customer.application_count}
                    </Badge>
                  )}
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
          hrefFor={(target) => listHref("/customers", { q: search, page: target })}
        />
      </div>
    </>
  );
}
