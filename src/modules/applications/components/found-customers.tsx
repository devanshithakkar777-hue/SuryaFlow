import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Section } from "@/components/section";
import { listHref } from "@/lib/search-params";
import type { CustomerRow } from "@/modules/customers/queries";

const SHOWN = 5;

/** Customers that match the header search. The applications that match stand below them. */
export function FoundCustomers({ customers, total, search }: { customers: CustomerRow[]; total: number; search: string }) {
  return (
    <Section
      id="found-customers"
      title={total === 1 ? "1 customer found" : `${total} customers found`}
      action={
        total > SHOWN && (
          <Link href={listHref("/customers", { q: search })} className="link text-xs">
            See all {total}
          </Link>
        )
      }
    >
      <ul className="divide-y">
        {customers.slice(0, SHOWN).map((customer) => (
          <li key={customer.id}>
            <Link
              href={`/customers/${customer.id}`}
              className="flex min-h-11 items-center gap-3 px-5 py-2.5 transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
              <span className="min-w-0 flex-1 break-words">
                <span className="font-medium">{customer.full_name}</span>{" "}
                <span className="font-mono text-xs text-muted-foreground">{customer.phone}</span>
              </span>
              <span className="text-xs text-muted-foreground">
                {customer.application_count === 0
                  ? "No application yet"
                  : customer.application_count === 1
                    ? "1 application"
                    : `${customer.application_count} applications`}
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
