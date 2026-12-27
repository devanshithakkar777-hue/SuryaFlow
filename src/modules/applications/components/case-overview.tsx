import { ArrowRight, CircleCheck, CircleDashed, Landmark } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import type { CaseReadiness, ReadinessLine } from "../readiness";

/** The next action, three separate kinds of readiness, and everything that stands in the way. */
export function CaseOverview({ readiness }: { readiness: CaseReadiness }) {
  const { next, exceptions } = readiness;
  return (
    <section aria-labelledby="next-action" className="surface mb-6 overflow-clip">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
        <div className="min-w-0 flex-1 basis-72">
          <h2 id="next-action" className="text-xs font-normal text-muted-foreground">
            Next action
          </h2>
          <p className="text-base font-semibold break-words">{next ? next.title : "Nothing. This application is closed."}</p>
          {next?.detail && <p className="break-words">{next.detail}</p>}
          {next && <p className="text-muted-foreground">{next.who}</p>}
        </div>
        {next && (
          <Button asChild>
            <Link href={next.href}>
              {next.action}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        )}
      </div>
      <dl className="grid border-t bg-muted/50 max-md:divide-y md:grid-cols-3 md:divide-x">
        <Line label="Documents" line={readiness.documents} />
        <Line label="Our work" line={readiness.work} />
        <Line label="Official status, recorded by staff" line={readiness.official} />
      </dl>
      {exceptions.length > 0 && (
        <div className="border-t">
          <h3 className="px-5 pt-4 pb-1">Needs attention ({exceptions.length})</h3>
          <ul className="divide-y">
            {exceptions.map((exception) => (
              <li
                key={exception.key}
                className="grid items-center gap-x-4 gap-y-1 px-5 py-2.5 sm:grid-cols-[10.5rem_minmax(0,1fr)_minmax(0,16rem)]"
              >
                <Badge variant={exception.tone} className="justify-self-start">
                  {exception.label}
                </Badge>
                <span className="min-w-0 break-words">
                  {exception.text}
                  {exception.acknowledged && (
                    <span className="block text-xs text-muted-foreground">
                      Seen by {exception.acknowledged.by}, look again {formatDate(exception.acknowledged.until)}:{" "}
                      {exception.acknowledged.note}
                    </span>
                  )}
                </span>
                <Link href={exception.href} className="link inline-flex min-h-11 items-center sm:min-h-0 sm:justify-self-end sm:text-right">
                  {exception.action}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

const ICONS = {
  ready: { icon: CircleCheck, tone: "text-success", text: "Ready: " },
  not_ready: { icon: CircleDashed, tone: "text-warning", text: "Not ready: " },
  info: { icon: Landmark, tone: "text-muted-foreground", text: "" },
} as const;

function Line({ label, line }: { label: string; line: ReadinessLine }) {
  const { icon: Icon, tone, text } = ICONS[line.state];
  return (
    <div className="min-w-0 px-5 py-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd>
        <span className="mt-0.5 flex items-start gap-1.5 font-medium">
          <Icon className={`mt-0.5 size-4 shrink-0 ${tone}`} aria-hidden />
          <span className="min-w-0">
            <span className="sr-only">{text}</span>
            {line.headline}
          </span>
        </span>
        <span className="block text-xs text-muted-foreground">{line.detail}</span>
      </dd>
    </div>
  );
}
