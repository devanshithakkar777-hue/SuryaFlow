import Link from "next/link";
import { Section } from "@/components/section";
import { formatDate } from "@/lib/format";
import { listReasonHistory, type LoggedReason } from "../queries";
import { CONDITION_NAMES, daysBetween, formatDays } from "../rules";

const SHOWN = 8;

/** How a logged reason ended, in words. */
export function reasonEnd({ cleared_at: cleared, cleared_status: status }: LoggedReason): string {
  if (!cleared) return "Still there";
  if (status === "on_hold") return `Paused with the application, ${formatDate(cleared)}`;
  return status === "open" ? `Went away ${formatDate(cleared)}` : `Closed with the application, ${formatDate(cleared)}`;
}
export const reasonLength = ({ appeared_at: from, cleared_at: to }: LoggedReason) => {
  const days = Math.max(daysBetween(from, to ?? new Date().toISOString()), 0);
  return days === 0 ? "less than a day" : formatDays(days);
};

/** When each monitoring reason of one application appeared and went away. */
export async function ReasonHistory({ applicationId }: { applicationId: string }) {
  const { items, total } = await listReasonHistory({ view: "all", reason: "", applicationId, page: 1 }, SHOWN);
  return (
    <Section id="reasons" title="Reasons over time" note="Found by the monitoring rules">
      {items.length === 0 ? (
        <p className="px-5 py-4 text-muted-foreground">No rule has applied to this application so far.</p>
      ) : (
        <ul className="divide-y">
          {items.map((item) => (
            <li key={item.id} className="px-5 py-3">
              <p className="font-medium">{CONDITION_NAMES[item.kind]}</p>
              <p className="break-words">{item.detail}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Appeared {formatDate(item.appeared_at)}. {reasonEnd(item)}, {reasonLength(item)}
              </p>
            </li>
          ))}
        </ul>
      )}
      {total > SHOWN && (
        <p className="border-t px-5 py-3">
          <Link href={`/monitoring/history?case=${applicationId}`} className="link">
            Show all {total}
          </Link>
        </p>
      )}
    </Section>
  );
}
