import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/*
 * Lists of records. A dense table on wide screens; the same rows stack into blocks on a phone.
 * A row opens its record: put one RowLink in the first cell and end the row with RowArrow.
 */

export function DataTable({ columns, children }: { columns: string[]; children: React.ReactNode }) {
  return (
    <table className="block w-full text-left md:table">
      <thead className="hidden text-xs text-muted-foreground md:table-header-group">
        <tr className="border-b bg-muted/60">
          {columns.map((column) => (
            <th key={column} scope="col" className="h-10 px-3 font-medium whitespace-nowrap first:pl-5">
              {column}
            </th>
          ))}
          <th className="w-10">
            <span className="sr-only">Open</span>
          </th>
        </tr>
      </thead>
      <tbody className="block divide-y md:table-row-group">{children}</tbody>
    </table>
  );
}

export function DataRow({ children }: { children: React.ReactNode }) {
  return (
    <tr className="group relative block space-y-1.5 px-5 py-4 pr-12 align-top transition-colors hover:bg-muted/60 md:table-row md:align-middle">
      {children}
    </tr>
  );
}

export function DataCell({ className, ...props }: React.ComponentProps<"td">) {
  return <td className={cn("block md:table-cell md:px-3 md:py-3 md:first:pl-5", className)} {...props} />;
}

/** The record's name. The whole row is its click area. */
export function RowLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
    >
      {children}
    </Link>
  );
}

export function RowArrow() {
  return (
    <td
      className="absolute top-1/2 right-4 -translate-y-1/2 md:static md:table-cell md:translate-y-0 md:pr-4"
      aria-hidden
    >
      <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
    </td>
  );
}
