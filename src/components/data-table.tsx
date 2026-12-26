import { ArrowDown, ArrowUp, ChevronRight, ChevronsUpDown } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/*
 * Lists of records. A dense table on wide screens; the same rows stack into blocks on a phone.
 * A row opens its record: put one RowLink in the first cell and end the row with RowArrow.
 */

export type Column = {
  label: string;
  /** Figures line up on the right. */
  align?: "right";
  /** Only for lists the server really sorts. The link applies the next order. */
  sort?: { href: string; direction: "ascending" | "descending" | "none" };
};

const SORT_ICONS = { ascending: ArrowUp, descending: ArrowDown, none: ChevronsUpDown };

function ColumnHead({ label, align, sort }: Column) {
  const SortIcon = sort && SORT_ICONS[sort.direction];
  return (
    <th
      scope="col"
      aria-sort={sort?.direction}
      className={cn("h-9 px-3 font-medium whitespace-nowrap first:pl-5", align === "right" && "text-right")}
    >
      {sort && SortIcon ? (
        <Link
          href={sort.href}
          scroll={false}
          className={cn(
            "focus-ring -mx-1 inline-flex items-center gap-1 rounded-sm px-1 py-1 hover:text-foreground",
            sort.direction !== "none" && "text-foreground",
          )}
        >
          {label}
          <SortIcon className="size-3" aria-hidden />
        </Link>
      ) : (
        label
      )}
    </th>
  );
}

export function DataTable({ columns, children }: { columns: (string | Column)[]; children: React.ReactNode }) {
  return (
    <table className="block w-full text-left lg:table">
      <thead className="hidden text-xs text-muted-foreground lg:table-header-group">
        <tr className="border-b bg-muted">
          {columns.map((column) => {
            const head = typeof column === "string" ? { label: column } : column;
            return <ColumnHead key={head.label} {...head} />;
          })}
          <th className="w-10">
            <span className="sr-only">Open</span>
          </th>
        </tr>
      </thead>
      <tbody className="block divide-y lg:table-row-group">{children}</tbody>
    </table>
  );
}

export function DataRow({ children }: { children: React.ReactNode }) {
  return (
    <tr className="group relative block space-y-1.5 px-5 py-4 pr-12 align-top transition-colors hover:bg-muted/70 lg:table-row lg:align-middle">
      {children}
    </tr>
  );
}

export function DataCell({ className, ...props }: React.ComponentProps<"td">) {
  return <td className={cn("block lg:table-cell lg:px-3 lg:py-3 lg:first:pl-5", className)} {...props} />;
}

/** The record's name. The whole row is its click area. */
export function RowLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="font-medium underline-offset-4 outline-none group-hover:underline group-hover:decoration-border-strong after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
    >
      {children}
    </Link>
  );
}

export function RowArrow() {
  return (
    <td
      className="absolute top-1/2 right-4 -translate-y-1/2 lg:static lg:table-cell lg:translate-y-0 lg:pr-4"
      aria-hidden
    >
      <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
    </td>
  );
}
