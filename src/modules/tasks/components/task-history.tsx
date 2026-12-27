import { Section } from "@/components/section";
import { formatDateTime } from "@/lib/format";
import { describeEvent, type TaskEvent } from "../history";

/** Every recorded change to a task, newest first. */
export function TaskHistory({ events, nameOf }: { events: TaskEvent[]; nameOf: (id: string) => string }) {
  return (
    <Section id="history" title="History">
      {events.length === 0 ? (
        <p className="p-5 text-muted-foreground">Changes from now on are listed here.</p>
      ) : (
        <ol className="divide-y">
          {events.map((event) => (
            <li key={event.id} className="space-y-0.5 px-5 py-3">
              <p>
                <span className="font-medium">{event.actor_id ? nameOf(event.actor_id) : "SuryaFlow"}</span>{" "}
                {describeEvent(event, nameOf)}
              </p>
              {event.reason && <p className="break-words text-muted-foreground">{event.reason}</p>}
              <p className="text-xs text-muted-foreground">{formatDateTime(event.at)}</p>
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}
