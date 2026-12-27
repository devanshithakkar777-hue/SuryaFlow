import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { pageParam, param, type SearchParams } from "@/lib/search-params";
import { requireMember } from "@/modules/identity/session";
import { MessageList } from "@/modules/notifications/components/message-list";
import { countUnread, listMessages } from "@/modules/notifications/queries";

export const metadata: Metadata = { title: "Updates" };

export default async function FieldUpdatesPage({ searchParams }: { searchParams: SearchParams }) {
  await requireMember(["field"]);
  const params = await searchParams;
  const unreadOnly = param(params, "show") !== "all";
  const page = pageParam(params);
  const [{ messages, total }, unread] = await Promise.all([listMessages({ unreadOnly, page }), countUnread()]);
  return (
    <>
      <PageHeader back={{ href: "/field", label: "My tasks" }} title="Updates from the office" />
      {/* The office uses the same list with smaller controls. */}
      <div className="[&_nav_a]:min-h-11">
        <MessageList
          path="/field/updates"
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
