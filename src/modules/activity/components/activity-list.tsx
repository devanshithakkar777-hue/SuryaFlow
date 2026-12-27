import {
  ArrowRight,
  Ban,
  CircleCheck,
  CircleX,
  FileUp,
  History,
  ListPlus,
  MessageSquareText,
  NotebookPen,
  OctagonAlert,
  PackageMinus,
  PackagePlus,
  PencilLine,
  RefreshCw,
  Send,
  Undo2,
} from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/states";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ActivityItem } from "../queries";

const PLAIN = "bg-secondary text-muted-foreground";
const ICONS = {
  stage_recorded: { icon: ArrowRight, tone: "bg-accent text-accent-foreground" },
  stage_moved_back: { icon: Undo2, tone: "bg-warning-surface text-warning" },
  stage_imported: { icon: ArrowRight, tone: "bg-accent text-accent-foreground" },
  document_uploaded: { icon: FileUp, tone: PLAIN },
  document_verified: { icon: CircleCheck, tone: "bg-success-surface text-success" },
  document_rejected: { icon: CircleX, tone: "bg-destructive-surface text-destructive" },
  document_reopened: { icon: Undo2, tone: "bg-warning-surface text-warning" },
  task_created: { icon: ListPlus, tone: PLAIN },
  task_completed: { icon: CircleCheck, tone: "bg-success-surface text-success" },
  task_started: { icon: ArrowRight, tone: PLAIN },
  task_blocked: { icon: OctagonAlert, tone: "bg-destructive-surface text-destructive" },
  task_noted: { icon: PencilLine, tone: PLAIN },
  task_reopened: { icon: Undo2, tone: PLAIN },
  task_cancelled: { icon: Ban, tone: PLAIN },
  task_assigned: { icon: PencilLine, tone: PLAIN },
  task_rescheduled: { icon: PencilLine, tone: PLAIN },
  task_accepted: { icon: CircleCheck, tone: "bg-success-surface text-success" },
  status_changed: { icon: RefreshCw, tone: "bg-warning-surface text-warning" },
  details_updated: { icon: PencilLine, tone: PLAIN },
  equipment_recorded: { icon: PackagePlus, tone: PLAIN },
  equipment_changed: { icon: PencilLine, tone: PLAIN },
  equipment_removed: { icon: PackageMinus, tone: "bg-warning-surface text-warning" },
  note_added: { icon: NotebookPen, tone: PLAIN },
  message_prepared: { icon: MessageSquareText, tone: PLAIN },
  message_sent: { icon: Send, tone: "bg-accent text-accent-foreground" },
  message_sent_withdrawn: { icon: Undo2, tone: "bg-warning-surface text-warning" },
} as const;

/** `showApplication` names and links the application, for lists that cover several. */
export function ActivityList({ items, showApplication }: { items: ActivityItem[]; showApplication: boolean }) {
  if (items.length === 0) {
    return (
      <EmptyState icon={History} title="Nothing recorded yet">
        Stages, documents, tasks, equipment, notes and customer messages appear here.
      </EmptyState>
    );
  }
  return (
    <ol className="px-5 py-4">
      {items.map((item) => {
        const { icon: Icon, tone } = ICONS[item.kind];
        return (
          <li
            key={item.key}
            className="relative flex gap-3 pb-4 before:absolute before:top-8 before:bottom-0 before:left-3.5 before:w-px before:bg-border last:pb-0 last:before:hidden"
          >
            <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full", tone)}>
              <Icon className="size-3.5" aria-hidden />
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="break-words">
                <span className="font-medium">{item.actor}</span> {item.action} {item.detail}
              </p>
              {item.changes.length > 0 && (
                <dl className="mt-1 space-y-0.5 text-xs">
                  {item.changes.map(({ label, from, to }) => (
                    <div key={label}>
                      <dt className="inline text-muted-foreground">{label}: </dt>
                      <dd className="inline break-words">
                        <span className="sr-only">from </span>
                        <span className="text-muted-foreground">{from}</span>
                        <ArrowRight className="mx-1 inline size-3 text-muted-foreground" aria-hidden />
                        <span className="sr-only"> to </span>
                        <span className="font-medium">{to}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              <p className="mt-0.5 text-xs text-muted-foreground">
                <time dateTime={item.at}>{formatDateTime(item.at)}</time>
                {showApplication && (
                  <>
                    {", "}
                    <Link
                      href={`/applications/${item.applicationId}`}
                      className="underline decoration-border-strong underline-offset-2 hover:text-foreground"
                    >
                      {item.customerName} <span className="font-mono">{item.reference}</span>
                    </Link>
                  </>
                )}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
