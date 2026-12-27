import { CalendarClock } from "lucide-react";
import Link from "next/link";
import type { DeadlineAlert } from "../queries";

const SHOWN = 3;

function timeLeft(days: number | null) {
  if (days === null) return "";
  if (days < 0) return days === -1 ? "1 day past" : `${-days} days past`;
  if (days === 0) return "ends today";
  return days === 1 ? "1 day left" : `${days} days left`;
}

/** Official limits only. Our own targets stay in the list below, so this strip keeps its weight. */
export function DeadlineAlerts({ alerts }: { alerts: DeadlineAlert[] }) {
  if (alerts.length === 0) return null;
  return (
    <section
      aria-labelledby="deadlines"
      className="flex gap-3 rounded-xl border border-destructive/30 bg-destructive-surface px-4 py-3 md:px-5"
    >
      <CalendarClock className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
      <div className="min-w-0 flex-1">
        <h2 id="deadlines" className="text-sm font-semibold text-destructive">
          {alerts.length === 1 ? "1 official limit is near or passed" : `${alerts.length} official limits are near or passed`}
        </h2>
        <ul className="mt-1 space-y-1">
          {alerts.slice(0, SHOWN).map((alert) => (
            <li key={alert.key} className="break-words max-md:py-1.5">
              <Link
                href={`/applications/${alert.applicationId}`}
                className="focus-ring rounded-sm font-medium underline decoration-destructive/40 underline-offset-4 hover:decoration-current"
              >
                {alert.customerName}
              </Link>{" "}
              <span className="font-mono text-xs">{alert.reference}</span>. {alert.text}
              {alert.daysLeft !== null && (
                <>
                  , <span className="font-semibold">{timeLeft(alert.daysLeft)}</span>
                </>
              )}
            </li>
          ))}
        </ul>
        {alerts.length > SHOWN && (
          <Link
            href="/monitoring?reason=official_deadline"
            className="focus-ring mt-1 inline-flex min-h-11 items-center rounded-sm font-medium underline underline-offset-4 md:min-h-8"
          >
            See all {alerts.length}
          </Link>
        )}
      </div>
    </section>
  );
}
