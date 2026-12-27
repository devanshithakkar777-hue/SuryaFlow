import { FileQuestion, FileX2, MessageSquareText, MessagesSquare, Send } from "lucide-react";
import Link from "next/link";
import { Disclosure } from "@/components/disclosure";
import { EmptyState } from "@/components/states";
import { listHref } from "@/lib/search-params";
import type { CustomerUpdate } from "../customer-updates";

const SHOWN = 5;

const KINDS = {
  document_replacement: { icon: FileX2, title: "Ask for a new copy", action: "Write message" },
  document_request: { icon: FileQuestion, title: "Ask for missing documents", action: "Write message" },
  progress_update: { icon: MessageSquareText, title: "Share the recorded progress", action: "Write message" },
} as const;

function Rows({ updates }: { updates: CustomerUpdate[] }) {
  return (
    <ul className="divide-y">
      {updates.map((update) => {
        const kind = KINDS[update.category];
        const Icon = update.messageId ? Send : kind.icon;
        const href = update.messageId
          ? `/communications/${update.messageId}`
          : listHref("/communications/new", { application: update.applicationId, type: update.category });
        return (
          <li key={update.applicationId} className="flex flex-wrap items-center gap-x-4 gap-y-1 bg-card px-5 py-3">
            <Icon className="size-4 shrink-0 text-muted-foreground max-sm:hidden" aria-hidden />
            <div className="min-w-0 flex-1 basis-52 break-words">
              <p>
                <Link href={`/applications/${update.applicationId}`} className="focus-ring rounded-sm font-medium underline-offset-4 hover:underline">
                  {update.customerName}
                </Link>{" "}
                <span className="font-mono text-xs text-muted-foreground">{update.reference}</span>
              </p>
              <p className="text-muted-foreground">
                {kind.title}: {update.detail}
              </p>
            </div>
            <Link
              href={href}
              className="focus-ring inline-flex min-h-11 items-center rounded-sm font-medium text-primary underline-offset-4 hover:underline md:min-h-8"
            >
              {update.messageId ? "Send the reviewed message" : kind.action}
              <span className="sr-only"> for {update.customerName}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Whose customer can be told something today. Staff review and send every message themselves. */
export function CustomerUpdates({ updates, unconfirmed }: { updates: CustomerUpdate[]; unconfirmed: number }) {
  return (
    <>
      {updates.length === 0 ? (
        <EmptyState icon={MessagesSquare} title="Every customer is up to date">
          Customers appear here when a stage was recorded or a document is needed, and no message about it was recorded
          as sent.
        </EmptyState>
      ) : (
        <Rows updates={updates.slice(0, SHOWN)} />
      )}
      {updates.length > SHOWN && (
        <div className="border-t">
          <Disclosure label={`Show ${updates.length - SHOWN} more`}>
            <div className="-m-5">
              <Rows updates={updates.slice(SHOWN)} />
            </div>
          </Disclosure>
        </div>
      )}
      {unconfirmed > 0 && (
        <p className="border-t bg-muted px-5 py-3 text-xs text-muted-foreground">
          {unconfirmed === 1 ? "1 application has" : `${unconfirmed} applications have`} a stage to confirm first: its
          evidence is missing or a document no longer matches. Do not tell the customer yet.
        </p>
      )}
    </>
  );
}
