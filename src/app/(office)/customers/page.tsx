import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { SearchForm } from "@/components/search-form";
import { EmptyState } from "@/components/states";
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
        actions={
          <Button asChild>
            <Link href="/customers/new">Add customer</Link>
          </Button>
        }
      />
      <div className="rounded-md border bg-card">
        <SearchForm label="Find a customer" placeholder="Name, mobile number or email" value={search} />
        {customers.length === 0 ? (
          <EmptyState title={search ? "No customer matches" : "No customers yet"}>
            {search ? "Check the spelling, or search by mobile number." : "Add a customer to start their application."}
          </EmptyState>
        ) : (
          <ul className="divide-y">
            {customers.map((customer) => (
              <li
                key={customer.id}
                className="grid gap-x-4 gap-y-0.5 px-4 py-2.5 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)]"
              >
                <Link href={`/customers/${customer.id}`} className="font-medium underline-offset-2 hover:underline">
                  {customer.full_name}
                </Link>
                <span className="font-mono text-xs leading-5">{customer.phone}</span>
                <span className="truncate text-muted-foreground">{customer.email}</span>
                <span className="text-muted-foreground">
                  {customer.application_count === 0
                    ? "No application"
                    : `${customer.live_count} live of ${customer.application_count}`}
                </span>
              </li>
            ))}
          </ul>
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
