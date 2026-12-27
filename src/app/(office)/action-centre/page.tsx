import { ChevronRight, CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { pageParam, param, type SearchParams } from "@/lib/search-params";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { MessageList } from "@/modules/notifications/components/message-list";
import { countUnread, listMessages, listOpenWork } from "@/modules/notifications/queries";

export const metadata: Metadata = { title: "Action centre" };

export default async function ActionCentrePage({ searchParams }: { searchParams: SearchParams }) {
  const member = await requireMember(OFFICE_ROLES);
  const params = await searchParams;
  const unreadOnly = param(params, "show") !== "all";
  const page = pageParam(params);
  const [work, { messages, total }, unread] = await Promise.all([
    listOpenWork(member.id),
    listMessages({ unreadOnly, page }),
    countUnread(),
  ]);
  return (
    <>
      <PageHeader title="Action centre" description="What waits for you, and what changed." />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Section id="open-work" title="Needs action now" note="Stays until the work is done">
          {work.length === 0 ? (
            <EmptyState icon={CircleCheck} title="Nothing waits for you">
              Overdue, blocked and finished field work appears here.
            </EmptyState>
          ) : (
            <ul className="divide-y">
              {work.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="flex min-h-14 items-center gap-3 px-5 py-3 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                  >
                    <span className="min-w-8 text-xl font-semibold tabular-nums">{item.count}</span>
                    <span className="flex-1">{item.label}</span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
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
    </>
  );
}
