import Link from "next/link";
import { EmptyState } from "@/components/states";
import { formatDateTime } from "@/lib/format";
import type { ActivityItem } from "../queries";

/** `showApplication` names and links the application, for lists that cover several. */
export function ActivityList({ items, showApplication }: { items: ActivityItem[]; showApplication: boolean }) {
  if (items.length === 0) {
    return (
      <EmptyState title="Nothing recorded yet">
        Stage updates, uploads, document reviews and completed tasks appear here.
      </EmptyState>
    );
  }
  return (
    <ol className="divide-y">
      {items.map((item) => (
        <li key={item.key} className="px-4 py-2.5">
          <p>
            <span className="font-medium">{item.actor}</span> {item.action} {item.detail}
          </p>
          <p className="text-xs text-muted-foreground">
            <time dateTime={item.at}>{formatDateTime(item.at)}</time>
            {showApplication && (
              <>
                {", "}
                <Link href={`/applications/${item.applicationId}`} className="underline underline-offset-2">
                  {item.customerName} <span className="font-mono">{item.reference}</span>
                </Link>
              </>
            )}
          </p>
        </li>
      ))}
    </ol>
  );
}
