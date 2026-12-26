import Link from "next/link";
import { EmptyState } from "@/components/states";
import { formatDate } from "@/lib/format";
import type { QueueItem } from "../queries";
import { ReasonList } from "./reason-list";

/** A dense table on wide screens; the same rows stack into blocks on a phone. */
export function AttentionList({ items }: { items: QueueItem[] }) {
  if (items.length === 0) {
    return (
      <EmptyState title="No application needs action">
        Applications appear here when a document is missing, a task is overdue or nothing has been recorded for too long.
      </EmptyState>
    );
  }
  return (
    <table className="block w-full text-left md:table">
      <thead className="hidden text-xs text-muted-foreground md:table-header-group">
        <tr className="border-b">
          <th scope="col" className="px-4 py-2 font-medium">Application</th>
          <th scope="col" className="px-3 py-2 font-medium">Why it needs action</th>
          <th scope="col" className="px-3 py-2 font-medium">Stage</th>
          <th scope="col" className="px-4 py-2 font-medium">Owner</th>
        </tr>
      </thead>
      <tbody className="block divide-y md:table-row-group">
        {items.map((item) => (
          <tr key={item.id} className="block space-y-2 px-4 py-3 align-top md:table-row md:space-y-0">
            <td className="block md:table-cell md:w-52 md:px-4 md:py-2.5">
              <Link href={`/applications/${item.id}`} className="block font-medium underline-offset-2 hover:underline">
                {item.customerName}
              </Link>
              <span className="text-xs text-muted-foreground">
                <span className="font-mono">{item.reference}</span>, {item.city}
              </span>
            </td>
            <td className="block md:table-cell md:px-3 md:py-2.5">
              <ReasonList reasons={item.reasons} />
            </td>
            <td className="block md:table-cell md:w-48 md:px-3 md:py-2.5">
              <span className="md:block">{item.stage}</span>
              <span className="text-xs text-muted-foreground max-md:before:content-[',_']">
                last progress {formatDate(item.lastProgressAt)}
              </span>
            </td>
            <td className="block text-muted-foreground md:table-cell md:w-40 md:px-4 md:py-2.5 md:text-foreground">
              <span className="md:hidden">Owner: </span>
              {item.owner}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
