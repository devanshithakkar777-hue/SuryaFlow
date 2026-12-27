import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AttentionItem } from "@/components/attention-item";
import { Metric, MetricStrip } from "@/components/metric-strip";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { listHref, pageParam, param, type SearchParams } from "@/lib/search-params";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { MessageList } from "@/modules/notifications/components/message-list";
import { countOpenWork, countUnread, listMessages, listOpenWork } from "@/modules/notifications/queries";

export const metadata: Metadata = { title: "Action centre" };

/** Enough to start the day with. The rest opens in place. */
const FIRST = 10;

export default async function ActionCentrePage({ searchParams }: { searchParams: SearchParams }) {
  const member = await requireMember(OFFICE_ROLES);
  const params = await searchParams;
  const unreadOnly = param(params, "show") !== "all";
  const page = pageParam(params);
  const [counts, { items, setAside, cut }, { messages, total }, unread] = await Promise.all([
    countOpenWork(member.id),
    listOpenWork(member.id),
    listMessages({ unreadOnly, page }),
    countUnread(),
  ]);
  const entries = items.map((item) => (
    <AttentionItem key={item.key} tone={item.tone} title={item.title} next={item.next} who={item.who && `Responsible: ${item.who}`}>
      <p className="text-foreground">{item.text}</p>
      <p>{item.why}</p>
      <p className="mt-1 text-xs">
        {item.about}
        {item.more > 0 && `. ${item.more} more ${item.more === 1 ? "reason" : "reasons"} on this application`}
      </p>
    </AttentionItem>
  ));
  const rest = entries.slice(FIRST);
  return (
    <>
      <PageHeader
        title="Action centre"
        description={
          items.length === 0
            ? "Nothing waits for you right now."
            : `${items.length}${cut ? " or more" : ""} ${items.length === 1 ? "thing needs" : "things need"} you or the office now.`
        }
      />
      <div className="space-y-6">
        <MetricStrip>
          <Metric
            label="Blocked tasks"
            value={counts.blocked}
            note="Work that stands still"
            tone={counts.blocked > 0 ? "danger" : "neutral"}
            href="/tasks?show=blocked"
          />
          <Metric
            label="Your overdue tasks"
            value={counts.overdue}
            note="Past their due date"
            tone={counts.overdue > 0 ? "danger" : "neutral"}
            href={listHref("/tasks", { show: "overdue", person: member.id })}
          />
          <Metric
            label="Finished work to check"
            value={counts.review}
            note="Sent in by technicians"
            tone={counts.review > 0 ? "warning" : "neutral"}
            href="/tasks?show=review"
          />
          <Metric
            label="Tasks without an owner"
            value={counts.needsOwner}
            note="Nobody is doing them"
            tone={counts.needsOwner > 0 ? "warning" : "neutral"}
            href="/tasks?show=needs_owner"
          />
        </MetricStrip>
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <Section id="open-work" title="Needs action now" note="Stays until the work is done">
            {items.length === 0 ? (
              <EmptyState icon={CircleCheck} title="Nothing waits for you">
                Blocked work, late tasks, finished field work and problems on your applications appear here.
              </EmptyState>
            ) : (
              <ul className="divide-y">{entries.slice(0, FIRST)}</ul>
            )}
            {rest.length > 0 && (
              <details className="group border-t">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center font-medium text-primary transition-colors outline-none group-open:hidden hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
                  Show {rest.length} more
                </summary>
                <ul className="divide-y">{rest}</ul>
              </details>
            )}
            {(cut || setAside > 0) && (
              <p className="border-t px-5 py-3 text-muted-foreground">
                {cut && "Only the most urgent work is listed. "}
                {setAside > 0 && `${setAside} ${setAside === 1 ? "reason was" : "reasons were"} set aside for later. `}
                <Link href="/monitoring" className="link">
                  Open Monitoring
                </Link>
              </p>
            )}
          </Section>
          <MessageList
            path="/action-centre"
            messages={messages}
            total={total}
            unread={unread}
            unreadOnly={unreadOnly}
            page={page}
          />
        </div>
      </div>
    </>
  );
}
