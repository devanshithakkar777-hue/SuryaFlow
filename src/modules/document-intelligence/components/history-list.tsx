import { BadgeCheck, CircleAlert, FileText, PencilLine, ScanText, Undo2, X } from "lucide-react";
import { ActivityTimeline, TimelineItem } from "@/components/activity-timeline";
import { formatDateTime } from "@/lib/format";
import type { DocumentHistory } from "../queries";

const KINDS = {
  file: { icon: FileText, tone: "neutral" },
  ai: { icon: ScanText, tone: "ai" },
  value: { icon: PencilLine, tone: "neutral" },
  verified: { icon: BadgeCheck, tone: "success" },
  rejected: { icon: X, tone: "danger" },
  reopened: { icon: Undo2, tone: "warning" },
  problem: { icon: CircleAlert, tone: "warning" },
} as const;

/** Every recorded step for one document, newest first, and the copies it replaced. */
export function HistoryList({ history: { events, earlier } }: { history: DocumentHistory }) {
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
          <ul className="mt-1 space-y-1">
            {earlier.map((copy) => (
              <li key={copy.id}>
                {copy.url ? (
                  <a href={copy.url} target="_blank" rel="noreferrer" className="link break-all">
                    {copy.original_name}
                  </a>
                ) : (
                  copy.original_name
                )}
                <span className="text-xs text-muted-foreground">, uploaded {formatDateTime(copy.uploaded_at)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
