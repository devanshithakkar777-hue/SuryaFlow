import { ArrowRight, CircleAlert, CircleCheckBig, CircleDot, TriangleAlert, UserRound } from "lucide-react";
import Link from "next/link";
import { StageTrack } from "@/components/stage-track";
import { PhoneFold } from "@/components/phone-fold";
import { EmptyState } from "@/components/states";
import { formatDate } from "@/lib/format";
import { PHONE_EXTRA } from "@/lib/phone";
import { cn } from "@/lib/utils";
import type { QueueItem } from "../queries";

/** How many rows a phone shows at first. */
const ON_PHONE = 4;

const LEVELS = [
  { priority: "urgent", label: "Urgent", text: "text-destructive" },
  { priority: "high", label: "High", text: "text-warning" },
  { priority: "normal", label: "Normal", text: "text-muted-foreground" },
] as const;

const TONES = {
  danger: { icon: TriangleAlert, mark: "bg-destructive-surface text-destructive" },
  warning: { icon: CircleAlert, mark: "bg-warning-surface text-warning" },
  neutral: { icon: CircleDot, mark: "bg-secondary text-muted-foreground" },
} as const;

/** The other reasons by name only. The application page has them in full. */
function alsoText(reasons: QueueItem["reasons"]) {
  const names = [...new Set(reasons.slice(1).map((reason) => reason.label.toLowerCase()))];
  return names.length > 0 ? `Also: ${names.join(", ")}` : null;
}

function Row({ item, stageCodes, extra }: { item: QueueItem; stageCodes: string[]; extra: boolean }) {
  const [lead] = item.reasons;
  const { icon: Icon, mark } = TONES[lead.tone];
  const also = alsoText(item.reasons);
  const step = stageCodes.indexOf(item.stageCode) + 1;
  return (
    <li className={cn("group relative flex gap-3 px-5 py-4 transition-colors hover:bg-muted/60", extra && PHONE_EXTRA)}>
      <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg", mark)} aria-hidden>
        <Icon className="size-4" />
      </span>
      <div className="grid min-w-0 flex-1 gap-x-6 gap-y-3 md:grid-cols-[minmax(0,1fr)_minmax(0,15rem)]">
        <div className="min-w-0 break-words">
          <p>
            <Link
              href={`/applications/${item.id}`}
              className="font-semibold underline-offset-4 outline-none group-hover:underline group-hover:decoration-border-strong after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
            >
              {item.customerName}
            </Link>{" "}
            <span className="text-xs text-muted-foreground">
              <span className="font-mono">{item.reference}</span>, {item.city}
            </span>
          </p>
          <p className="mt-0.5">
            <span className="font-medium">{lead.label}.</span> {lead.text}
          </p>
          {also && <p className="mt-0.5 text-xs text-muted-foreground">{also}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            {step > 0 && <StageTrack bare step={step} total={stageCodes.length} label={item.stage} className="w-28" />}
            <span className="min-w-0 flex-1 basis-40">
              {item.stage}
              <span className="text-muted-foreground">, last progress {formatDate(item.lastProgressAt)}</span>
            </span>
          </div>
        </div>
        <div className="min-w-0">
          {/* Above the row's own link: it opens the record the step is about. */}
          <Link
            href={item.nextHref}
            className="focus-ring group/next relative z-10 inline-flex items-start gap-1.5 rounded-sm py-0.5 font-medium text-primary underline-offset-4 hover:underline"
          >
            {item.nextStep}
            <ArrowRight
              className="mt-[0.1875rem] size-3.5 shrink-0 transition-transform group-hover/next:translate-x-0.5"
              aria-hidden
            />
          </Link>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <UserRound className="size-3.5 shrink-0" aria-hidden />
            <span>
              <span className="sr-only">Responsible: </span>
              {item.responsible}
            </span>
          </p>
        </div>
      </div>
    </li>
  );
}

/** What to work on, most urgent first. Each row: who, the main reason, how far the case is, the next step. */
export function AttentionList({ items, stageCodes }: { items: QueueItem[]; stageCodes: string[] }) {
  if (items.length === 0) {
    return (
      <EmptyState icon={CircleCheckBig} title="No application needs action">
        Applications appear here when a document is missing or no longer matches, a task is blocked or overdue, or
        nothing has been recorded for too long.
      </EmptyState>
    );
  }
  // In the order of the page, so that the first rows on a phone are the most urgent ones.
  const ordered = LEVELS.flatMap(({ priority }) => items.filter((item) => item.priority === priority));
  const isExtra = (item: QueueItem) => ordered.indexOf(item) >= ON_PHONE;
  const list = LEVELS.map(({ priority, label, text }) => {
    const rows = ordered.filter((item) => item.priority === priority);
    if (rows.length === 0) return null;
    return (
      <div key={priority} className={cn("border-b last:border-b-0", rows.every(isExtra) && PHONE_EXTRA)}>
        <h3 className={cn("border-b bg-muted px-5 py-1.5 text-xs font-semibold", text)}>
          {label} <span className="font-normal text-muted-foreground tabular-nums">({rows.length})</span>
        </h3>
        <ul className="divide-y">
          {rows.map((item) => (
            <Row key={item.id} item={item} stageCodes={stageCodes} extra={isExtra(item)} />
          ))}
        </ul>
      </div>
    );
  });
  return ordered.length > ON_PHONE ? <PhoneFold label={`Show ${ordered.length - ON_PHONE} more here`}>{list}</PhoneFold> : list;
}
