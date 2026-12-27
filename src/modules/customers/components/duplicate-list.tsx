import Link from "next/link";
import type { PossibleDuplicate } from "../workspace";

/** Other customers that share a number, an email or a name. Opens in a new tab, so a half-filled form is kept. */
export function DuplicateList({ duplicates }: { duplicates: PossibleDuplicate[] }) {
  return (
    <ul className="space-y-1.5">
      {duplicates.map((customer) => (
        <li key={customer.id}>
          <Link href={`/customers/${customer.id}`} target="_blank" className="link font-medium">
            {customer.fullName}
            <span className="sr-only"> (opens in a new tab)</span>
          </Link>{" "}
          <span className="font-mono text-xs">{customer.phone}</span>
          <span className="text-muted-foreground"> has the same {customer.same.join(" and ")}</span>
        </li>
      ))}
    </ul>
  );
}
