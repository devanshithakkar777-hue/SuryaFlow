import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { SearchForm } from "@/components/search-form";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { param, type SearchParams } from "@/lib/search-params";
import { ApplicationForm } from "@/modules/applications/components/application-form";
import { listUtilityOptions } from "@/modules/applications/queries";
import { getCustomer, listCustomers } from "@/modules/customers/queries";
import { listOfficeOptions } from "@/modules/identity/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "New application" };

export default async function NewApplicationPage({ searchParams }: { searchParams: SearchParams }) {
  const member = await requireMember(OFFICE_ROLES);
  const params = await searchParams;
  const customerId = z.uuid().safeParse(param(params, "customer")).data;
  const customer = customerId ? await getCustomer(customerId) : null;
  if (!customer) return <ChooseCustomer search={param(params, "q")} />;

  const [utilities, owners] = await Promise.all([listUtilityOptions(), listOfficeOptions()]);
  return (
    <>
      <PageHeader title="New application" description={`For ${customer.full_name}`} />
      <div className="rounded-md border bg-card p-4">
        <ApplicationForm
          target={{ customerId: customer.id }}
          initial={{ ownerId: member.id }}
          utilities={utilities}
          owners={owners}
        />
      </div>
    </>
  );
}

async function ChooseCustomer({ search }: { search: string }) {
  const { customers } = await listCustomers({ search, page: 1 });
  return (
    <>
      <PageHeader
        title="New application"
        description="Choose the customer first."
        actions={
          <Button asChild variant="outline">
            <Link href="/customers/new">Add customer</Link>
          </Button>
        }
      />
      <div className="rounded-md border bg-card">
        <SearchForm label="Find a customer" placeholder="Name, mobile number or email" value={search} />
        {customers.length === 0 ? (
          <EmptyState title="No customer matches">Add the customer, then start their application.</EmptyState>
        ) : (
          <ul className="divide-y">
            {customers.map((customer) => (
              <li key={customer.id}>
                <Link
                  href={`/applications/new?customer=${customer.id}`}
                  className="flex min-h-11 items-center justify-between gap-4 px-4 py-2 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                >
                  <span className="font-medium">{customer.full_name}</span>
                  <span className="font-mono text-xs text-muted-foreground">{customer.phone}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
