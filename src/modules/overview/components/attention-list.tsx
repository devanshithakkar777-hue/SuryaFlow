import { CircleCheckBig } from "lucide-react";
import { DataCell, DataRow, DataTable, RowArrow, RowLink } from "@/components/data-table";
import { EmptyState } from "@/components/states";
import { formatDate } from "@/lib/format";
import type { QueueItem } from "../queries";
import { ReasonList } from "./reason-list";

export function AttentionList({ items }: { items: QueueItem[] }) {
  if (items.length === 0) {
    return (
      <EmptyState icon={CircleCheckBig} title="No application needs action">
        Applications appear here when a document is missing or no longer matches, a task is blocked or overdue, or
        nothing has been recorded for too long.
      </EmptyState>
    );
  }
  return (
    <DataTable columns={["Application", "Why it needs action"]}>
      {items.map((item) => (
        <DataRow key={item.id}>
          <DataCell className="align-top md:w-60">
            <RowLink href={`/applications/${item.id}`}>{item.customerName}</RowLink>
            <span className="block text-xs text-muted-foreground">
              <span className="font-mono">{item.reference}</span>, {item.city}
            </span>
            <span className="mt-1.5 block">{item.stage}</span>
            <span className="block text-xs text-muted-foreground">
              Last progress {formatDate(item.lastProgressAt)}, {item.owner}
            </span>
          </DataCell>
          <DataCell className="align-top">
            <ReasonList reasons={item.reasons} />
          </DataCell>
          <RowArrow />
        </DataRow>
      ))}
    </DataTable>
  );
}
