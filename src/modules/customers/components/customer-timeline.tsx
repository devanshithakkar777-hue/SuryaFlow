import {
  ArrowRight,
  FileText,
  History,
  ListChecks,
  MessageSquareText,
  NotebookPen,
  PencilLine,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { ActivityTimeline, TimelineItem, type TimelineTone } from "@/components/activity-timeline";
import { EmptyState } from "@/components/states";
import { formatDateTime } from "@/lib/format";
import type { ActivityItem } from "@/modules/activity/queries";
import type { RecordEvent } from "../records";

const RECORD_ICONS = { added: UserPlus, changed: PencilLine, note: NotebookPen, consent: ShieldCheck };

/** One icon for each kind of work, and colour only for what went wrong. */
function lookOf(kind: ActivityItem["kind"]): { icon: typeof History; tone: TimelineTone } {
  const tone = /blocked|rejected/.test(kind) ? "danger" : /back|reopened|withdrawn/.test(kind) ? "warning" : "neutral";
  if (kind.startsWith("stage_")) return { icon: ArrowRight, tone: tone === "neutral" ? "accent" : tone };
  if (kind.startsWith("document_")) return { icon: FileText, tone };
  if (kind.startsWith("task_")) return { icon: ListChecks, tone };
  if (kind.startsWith("message_")) return { icon: MessageSquareText, tone };
  return { icon: kind === "note_added" ? NotebookPen : PencilLine, tone };
}

type Props = { records: RecordEvent[]; activity: ActivityItem[]; limit: number };

/** Everything recorded about a customer and all their applications, newest first. */
export function CustomerTimeline({ records, activity, limit }: Props) {
  const entries = [
    ...records.map((event) => ({ ...event, application: null, icon: RECORD_ICONS[event.kind], tone: "neutral" as const })),
    ...activity.map((item) => ({
      key: item.key,
      at: item.at,
      author: item.actor,
      text: `${item.action} ${item.detail}`,
      application: { id: item.applicationId, reference: item.reference },
      ...lookOf(item.kind),
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit);
  if (entries.length === 0) {
    return (
      <EmptyState icon={History} title="Nothing recorded yet">
        Contact changes, notes, stages, documents, tasks and messages appear here.
      </EmptyState>
    );
  }
  return (
    <ActivityTimeline>
      {entries.map((entry) => (
        <TimelineItem
          key={entry.key}
          icon={entry.icon}
          tone={entry.tone}
          meta={
            <>
              <time dateTime={entry.at}>{formatDateTime(entry.at)}</time>
              {entry.application && (
                <>
                  {", "}
                  <Link
                    href={`/applications/${entry.application.id}`}
                    className="font-mono underline decoration-border-strong underline-offset-2 hover:text-foreground"
                  >
                    {entry.application.reference}
                  </Link>
                </>
              )}
            </>
          }
        >
          <span className="font-medium">{entry.author}</span> <span className="whitespace-pre-line">{entry.text}</span>
        </TimelineItem>
      ))}
    </ActivityTimeline>
  );
}
