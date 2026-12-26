import { FolderOpen, Mail, Phone, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Avatar } from "@/components/avatar";
import { DataCell, DataRow, DataTable, RowArrow, RowLink } from "@/components/data-table";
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
        back={{ href: "/customers", label: "Customers" }}
        leading={<Avatar name={customer.full_name} className="size-12 text-base" />}
        title={customer.full_name}
        description={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a href={`tel:+91${customer.phone}`} className="inline-flex items-center gap-1.5 hover:text-foreground">
              <Phone className="size-3.5" aria-hidden />
              <span className="font-mono text-xs">{customer.phone}</span>
            </a>
            {customer.email && (
              <a href={`mailto:${customer.email}`} className="inline-flex items-center gap-1.5 hover:text-foreground">
                <Mail className="size-3.5" aria-hidden />
                {customer.email}
              </a>
            )}
            <span>Customer since {formatDate(customer.created_at)}</span>
          </span>
        }
        actions={
          <Button asChild>
            <Link href={`/applications/new?customer=${customer.id}`}>
              <Plus aria-hidden />
              New application
            </Link>
          </Button>
        }
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Section id="applications" title="Applications">
          {customer.applications.length === 0 ? (
            <EmptyState icon={FolderOpen} title="No application yet">
              Start one when you have the electricity bill.
            </EmptyState>
          ) : (
            <DataTable columns={["Application", "Stage", "System and site", "Status"]}>
              {customer.applications.map((application) => (
                <DataRow key={application.id}>
                  <DataCell className="font-mono text-xs">
                    <RowLink href={`/applications/${application.id}`}>
                      {formatReference(application.reference_no)}
                    </RowLink>
                  </DataCell>
                  <DataCell>{application.scheme_stages.label}</DataCell>
                  <DataCell className="text-muted-foreground">
                    {application.capacity_kwp} kWp, {application.site_city}, {application.utility_code}
                  </DataCell>
                  <DataCell>
                    <StatusBadge status={application.status} />
                  </DataCell>
                  <RowArrow />
                </DataRow>
              ))}
            </DataTable>
          )}
        </Section>
        <Section id="details" title="Contact details">
          <div className="p-5">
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
