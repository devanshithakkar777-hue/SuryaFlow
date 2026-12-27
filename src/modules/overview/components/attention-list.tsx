import { CircleCheckBig } from "lucide-react";
import Link from "next/link";
import { DataCell, DataRow, DataTable, RowArrow, RowLink } from "@/components/data-table";
import { PriorityBadge } from "@/components/priority-badge";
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
    <DataTable columns={["Application", "Why it needs action", "Next step"]}>
      {items.map((item) => (
        <DataRow key={item.id}>
          <DataCell className="align-top lg:w-48">
            <RowLink href={`/applications/${item.id}`}>{item.customerName}</RowLink>
            <span className="block text-xs text-muted-foreground">
              <span className="font-mono">{item.reference}</span>, {item.city}
            </span>
            <span className="mt-1.5 block">{item.stage}</span>
            <span className="block text-xs text-muted-foreground">Last progress {formatDate(item.lastProgressAt)}</span>
          </DataCell>
          <DataCell className="align-top">
            <ReasonList reasons={item.reasons} inline />
          </DataCell>
          <DataCell className="align-top lg:w-48">
            <PriorityBadge level={item.priority} />
            {/* Above the row's own link: it opens the record the step is about. */}
            <Link href={item.nextHref} className="link relative z-10 mt-1 block w-fit">
              {item.nextStep}
            </Link>
            <span className="mt-1 block text-xs text-muted-foreground">Responsible: {item.responsible}</span>
          </DataCell>
          <RowArrow />
        </DataRow>
      ))}
    </DataTable>
  );
}
