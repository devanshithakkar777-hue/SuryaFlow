import {
  Bell,
  CalendarClock,
  ChevronRight,
  CircleSlash,
  ClipboardCheck,
  ListPlus,
  OctagonAlert,
  RotateCcw,
  Undo2,
  UserRoundCheck,
} from "lucide-react";
import { LinkTabs } from "@/components/link-tabs";
import { Pager } from "@/components/pager";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { listHref } from "@/lib/search-params";
import { cn } from "@/lib/utils";
import { markAllRead, openMessage } from "../actions";
import { MESSAGE_LABELS, MESSAGE_NEXT, type MessageKind } from "../labels";
import { MESSAGE_PAGE_SIZE, type Message } from "../queries";

const ICONS: Record<MessageKind, typeof Bell> = {
  task_assigned: ListPlus,
  task_moved: UserRoundCheck,
  task_rescheduled: CalendarClock,
  task_returned: Undo2,
  task_reopened: RotateCcw,
  task_cancelled: CircleSlash,
  task_blocked: OctagonAlert,
  task_to_check: ClipboardCheck,
};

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
    <section className="surface min-w-0 overflow-clip" aria-labelledby="updates">
      <div className="space-y-3 border-b px-5 py-3">
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-3">
          <h2 id="updates">Updates</h2>
          {unread > 0 && (
            <form action={markAllRead}>
              <Button type="submit" variant="ghost" size="sm" className="-mr-3 max-md:h-11">
                Mark all as read
              </Button>
            </form>
          )}
        </div>
        <LinkTabs
          label="Updates to show"
          tabs={[
            { label: "Unread", count: unread, href: path, active: unreadOnly },
            { label: "All", href: listHref(path, { show: "all" }), active: !unreadOnly },
          ]}
        />
      </div>
      {messages.length === 0 ? (
        <EmptyState icon={Bell} title={unreadOnly ? "Nothing new" : "No updates yet"}>
          You are told here when someone changes work that concerns you.
        </EmptyState>
      ) : (
        <ul className="divide-y">
          {messages.map((message) => {
            const kind = message.kind as MessageKind;
            const Icon = ICONS[kind] ?? Bell;
            return (
              <li key={message.id}>
                <form action={openMessage}>
                  <input type="hidden" name="id" value={message.id} />
                  <button
                    type="submit"
                    className="group flex min-h-14 w-full cursor-pointer gap-3 px-5 py-3.5 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg",
                        message.read_at ? "bg-secondary text-muted-foreground" : "bg-success-surface text-success",
                      )}
                    >
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      {!message.read_at && <span className="sr-only">Unread: </span>}
                      <span className="flex items-center gap-2">
                        <span className={message.read_at ? undefined : "font-semibold"}>{MESSAGE_LABELS[kind]}</span>
                        {!message.read_at && <span className="size-1.5 shrink-0 rounded-full bg-solar" aria-hidden />}
                      </span>
                      <span className="block break-words">{message.title}</span>
                      <span className="block text-muted-foreground">{MESSAGE_NEXT[kind]}.</span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {[message.about, formatDateTime(message.created_at)].filter(Boolean).join(", ")}
                      </span>
                    </span>
                    <ChevronRight
                      className="size-4 shrink-0 self-center text-muted-foreground transition-transform group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </button>
                </form>
              </li>
            );
          })}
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
