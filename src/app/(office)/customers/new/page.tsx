import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { CustomerForm } from "@/modules/customers/components/customer-form";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Add customer" };

export default async function NewCustomerPage() {
  await requireMember(OFFICE_ROLES);
  return (
    <>
      <PageHeader title="Add customer" description="You can start their application on the next page." />
      <div className="rounded-md border bg-card p-4">
        <CustomerForm />
      </div>
    </>
  );
}
