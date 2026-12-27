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
      <PageHeader
        back={{ href: "/customers", label: "Customers" }}
        title="Add customer"
        description="You can start their application on the next page."
      />
      <div className="surface max-w-3xl p-6">
        <CustomerForm />
      </div>
    </>
  );
}
