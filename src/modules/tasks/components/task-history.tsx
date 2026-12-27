import {
  CalendarClock,
  CalendarDays,
  CircleCheck,
  CirclePlus,
  ClipboardCheck,
  OctagonAlert,
  Pencil,
  RefreshCw,
  StickyNote,
  Undo2,
  UserRound,
} from "lucide-react";
import { ActivityTimeline, TimelineItem, type TimelineTone } from "@/components/activity-timeline";
import { Section } from "@/components/section";
import { formatDateTime } from "@/lib/format";
import { describeEvent, type TaskEvent } from "../history";

const ICONS: Record<string, typeof Pencil> = {
  created: CirclePlus,
  status: RefreshCw,
  note: StickyNote,
  assigned: UserRound,
  due_date: CalendarClock,
  visit: CalendarDays,
};

function markOf({ kind, to_value: to }: TaskEvent): { icon: typeof Pencil; tone: TimelineTone } {
  if (kind === "status" && to === "blocked") return { icon: OctagonAlert, tone: "danger" };
  if (kind === "status" && to === "done") return { icon: CircleCheck, tone: "success" };
  if (kind === "review") {
    return to === "accepted" ? { icon: ClipboardCheck, tone: "success" } : { icon: Undo2, tone: "warning" };
  }
  return { icon: ICONS[kind] ?? Pencil, tone: "neutral" };
}

/** Every recorded change to a task, newest first. */
export function TaskHistory({ events, nameOf }: { events: TaskEvent[]; nameOf: (id: string) => string }) {
  return (
    <Section id="history" title="History" note="Newest first">
      {events.length === 0 ? (
        <p className="p-5 text-muted-foreground">Changes from now on are listed here.</p>
      ) : (
        <ActivityTimeline>
          {events.map((event) => (
            <TimelineItem key={event.id} {...markOf(event)} meta={formatDateTime(event.at)}>
              <p>
                <span className="font-medium">{event.actor_id ? nameOf(event.actor_id) : "SuryaFlow"}</span>{" "}
                {describeEvent(event, nameOf)}
              </p>
              {event.reason && <p className="text-muted-foreground">{event.reason}</p>}
            </TimelineItem>
          ))}
        </ActivityTimeline>
      )}
    </Section>
  );
}
