import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { formatDate, formatReference } from "@/lib/format";
import { StatusBadge } from "@/modules/applications/components/status-badge";
import { CustomerForm } from "@/modules/customers/components/customer-form";
import { getCustomer } from "@/modules/customers/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerPage({ params }: { params: Promise<{ customerId: string }> }) {
  await requireMember(OFFICE_ROLES);
  const { customerId } = await params;
  if (!z.uuid().safeParse(customerId).success) notFound();
  const customer = await getCustomer(customerId);
  if (!customer) notFound();
  return (
    <>
      <PageHeader
        title={customer.full_name}
        description={`Customer since ${formatDate(customer.created_at)}`}
        actions={
          <Button asChild>
            <Link href={`/applications/new?customer=${customer.id}`}>New application</Link>
          </Button>
        }
      />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Section id="applications" title="Applications">
          {customer.applications.length === 0 ? (
            <EmptyState title="No application yet">Start one when you have the electricity bill.</EmptyState>
          ) : (
            <ul className="divide-y">
              {customer.applications.map((application) => (
                <li key={application.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-2.5">
                  <Link
                    href={`/applications/${application.id}`}
                    className="font-mono text-xs font-medium underline underline-offset-2"
                  >
                    {formatReference(application.reference_no)}
                  </Link>
                  <span className="min-w-0 flex-1">{application.scheme_stages.label}</span>
                  <span className="text-muted-foreground">
                    {application.capacity_kwp} kWp, {application.site_city}, {application.utility_code}
                  </span>
                  <StatusBadge status={application.status} />
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section id="details" title="Contact details">
          <div className="p-4">
            <CustomerForm
              customer={{
                id: customer.id,
                fullName: customer.full_name,
                phone: customer.phone,
                email: customer.email,
              }}
            />
          </div>
        </Section>
      </div>
    </>
  );
}
