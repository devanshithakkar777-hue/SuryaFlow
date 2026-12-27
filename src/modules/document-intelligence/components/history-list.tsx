import { BadgeCheck, CircleAlert, FileText, PencilLine, ScanText, Trash2, Undo2, X } from "lucide-react";
import { ActivityTimeline, TimelineItem } from "@/components/activity-timeline";
import { formatDateTime } from "@/lib/format";
import type { DocumentHistory } from "../queries";
import { RemoveFile } from "./remove-file";

const KINDS = {
  file: { icon: FileText, tone: "neutral" },
  ai: { icon: ScanText, tone: "ai" },
  value: { icon: PencilLine, tone: "neutral" },
  verified: { icon: BadgeCheck, tone: "success" },
  rejected: { icon: X, tone: "danger" },
  reopened: { icon: Undo2, tone: "warning" },
  problem: { icon: CircleAlert, tone: "warning" },
  removed: { icon: Trash2, tone: "danger" },
} as const;

/** Every recorded step for one document, newest first, and the copies it replaced. */
export function HistoryList({
  history: { events, earlier },
  canRemove,
}: {
  history: DocumentHistory;
  /** Whether this member may delete stored files. */
  canRemove: boolean;
}) {
  return (
    <>
      <ActivityTimeline>
        {events.map((event, index) => (
          <TimelineItem
            key={index}
            {...KINDS[event.kind]}
            meta={
              <>
                {event.actor}, <time dateTime={event.at}>{formatDateTime(event.at)}</time>
              </>
            }
          >
            <p className="font-medium">{event.text}</p>
            {event.detail && <p>{event.detail}</p>}
          </TimelineItem>
        ))}
      </ActivityTimeline>
      {earlier.length > 0 && (
        <div className="border-t bg-muted/50 px-5 py-4">
          <p className="font-medium">Earlier copies</p>
          <ul className="mt-2 divide-y">
            {earlier.map((copy) => (
              <li key={copy.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
                <span className="min-w-0 break-words">
                {copy.url ? (
                  <a href={copy.url} target="_blank" rel="noreferrer" className="link break-all">
                    {copy.original_name}
                  </a>
                ) : (
                  copy.original_name
                )}
                <span className="block text-xs text-muted-foreground">
                    Uploaded {formatDateTime(copy.uploaded_at)}
                    {copy.file_removal_at && (copy.file_deleted_at ? ". File removed" : ". File removal not finished")}
                  </span>
                </span>
                {canRemove && !copy.file_deleted_at && (
                  <RemoveFile documentId={copy.id} unfinished={copy.file_removal_at !== null} />
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
