import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { PageHeader } from "@/components/page-header";
import { SearchForm } from "@/components/search-form";
import { EmptyState } from "@/components/states";
import { formatReference } from "@/lib/format";
import { listApplications } from "@/modules/applications/queries";
import { listCustomers } from "@/modules/customers/queries";

type Props = {
  title: string;
  back: { href: string; label: string };
  /** This page, to clear the search. */
  path: string;
  search: string;
  notFound: boolean;
  hrefFor: (target: { applicationId: string } | { customerId: string }) => string;
};

/** Finds the application, or the customer without one, that a message or contact is about. */
export async function CasePicker({ title, back, path, search, notFound, hrefFor }: Props) {
  const [{ applications }, { customers }] = await Promise.all([
    listApplications({ search, status: "all", stage: "", ownerId: "", needsAttention: false, page: 1 }),
    listCustomers({ search, page: 1 }),
  ]);
  const rows = [
    ...applications.map((application) => ({
      key: application.id,
      href: hrefFor({ applicationId: application.id }),
      name: application.customer_name,
      detail: `${formatReference(application.reference_no)}, ${application.stage_label}`,
    })),
    ...customers
      .filter((customer) => customer.application_count === 0)
      .map((customer) => ({
        key: customer.id,
        href: hrefFor({ customerId: customer.id }),
        name: customer.full_name,
        detail: "No application yet",
      })),
  ];
  return (
    <>
      <PageHeader
        back={back}
        title={title}
        description={notFound ? "That application was not found. Choose another." : "Choose the customer or application."}
      />
      <div className="surface max-w-3xl overflow-clip">
        <SearchForm
          label="Find a customer or application"
          placeholder="Name, mobile, consumer or SF number"
          value={search}
          clearHref={search ? path : undefined}
        />
        {rows.length === 0 ? (
          <EmptyState title={search ? "Nothing matches" : "No customers yet"}>
            {search ? "Check the spelling, or search by mobile number." : "Add a customer first."}
          </EmptyState>
        ) : (
          <ul className="divide-y">
            {rows.map((row) => (
              <li key={row.key}>
                <Link
                  href={row.href}
                  className="focus-ring flex min-h-14 items-center gap-x-3 px-5 py-2 transition-colors hover:bg-muted"
                >
                  <Avatar name={row.name} />
                  <span className="min-w-0 flex-1 sm:flex sm:items-center sm:justify-between sm:gap-4">
                    <span className="block font-medium">{row.name}</span>
                    <span className="block text-xs text-muted-foreground">{row.detail}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
