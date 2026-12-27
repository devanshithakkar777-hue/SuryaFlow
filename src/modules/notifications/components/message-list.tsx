import { Bell, ChevronRight } from "lucide-react";
import { LinkTabs } from "@/components/link-tabs";
import { Pager } from "@/components/pager";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { listHref } from "@/lib/search-params";
import { cn } from "@/lib/utils";
import { markAllRead, openMessage } from "../actions";
import { MESSAGE_LABELS, type MessageKind } from "../labels";
import { MESSAGE_PAGE_SIZE, type Message } from "../queries";

type Props = {
  path: string;
  messages: Message[];
  total: number;
  unread: number;
  unreadOnly: boolean;
  page: number;
};

/** A person's own messages. Opening one marks it as read; the work itself does not change. */
export function MessageList({ path, messages, total, unread, unreadOnly, page }: Props) {
  const show = unreadOnly ? "" : "all";
  return (
    <section className="surface overflow-clip" aria-labelledby="updates">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
        <h2 id="updates">Updates</h2>
        <div className="flex flex-wrap items-center gap-2">
          <LinkTabs
            label="Updates to show"
            tabs={[
              { label: `Unread ${unread}`, href: path, active: unreadOnly },
              { label: "All", href: listHref(path, { show: "all" }), active: !unreadOnly },
            ]}
          />
          {unread > 0 && (
            <form action={markAllRead}>
              <Button type="submit" variant="ghost" className="max-md:h-11">
                Mark all as read
              </Button>
            </form>
          )}
        </div>
      </div>
      {messages.length === 0 ? (
        <EmptyState icon={Bell} title={unreadOnly ? "Nothing new" : "No updates yet"}>
          You are told here when someone changes work that concerns you.
        </EmptyState>
      ) : (
        <ul className="divide-y">
          {messages.map((message) => (
            <li key={message.id}>
              <form action={openMessage}>
                <input type="hidden" name="id" value={message.id} />
                <button
                  type="submit"
                  className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-5 py-3 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                >
                  <span
                    className={cn("size-2 shrink-0 rounded-full", message.read_at ? "bg-transparent" : "bg-primary")}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    {!message.read_at && <span className="sr-only">Unread: </span>}
                    <span className={cn("block", !message.read_at && "font-semibold")}>
                      {MESSAGE_LABELS[message.kind as MessageKind]}
                    </span>
                    <span className="block break-words">{message.title}</span>
                    <span className="block text-xs text-muted-foreground">
                      {[message.about, formatDateTime(message.created_at)].filter(Boolean).join(", ")}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <Pager
        page={page}
        pageSize={MESSAGE_PAGE_SIZE}
        total={total}
        hrefFor={(target) => listHref(path, { show, page: target })}
      />
    </section>
  );
}
