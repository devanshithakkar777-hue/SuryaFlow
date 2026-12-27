import { MessageSquareText, PenLine } from "lucide-react";
import Link from "next/link";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatReference } from "@/lib/format";
import { listHref } from "@/lib/search-params";
import { CATEGORY_LABELS } from "../labels";
import { composerHref, listMessages } from "../queries";
import { MessageStatus } from "./message-status";

type Props = { customerId: string; customerName: string; applicationId?: string };

/** The latest messages of one customer or one application, with the way to write another. */
export async function CustomerMessages({ customerId, customerName, applicationId }: Props) {
  const { messages, total } = await listMessages({ customerId, applicationId, pageSize: 3 });
  return (
    <Section
      id="messages"
      title="Messages to the customer"
      action={
        <Button asChild variant="outline" size="sm">
          <Link href={composerHref({ applicationId, customerId })}>
            <PenLine aria-hidden />
            Write a message
          </Link>
        </Button>
      }
    >
      {messages.length === 0 ? (
        <EmptyState icon={MessageSquareText} title="No messages yet">
          Drafts are written from the recorded facts. You check, copy and send them yourself.
        </EmptyState>
      ) : (
        <ul className="divide-y">
          {messages.map((message) => (
            <li key={message.id} className="space-y-1.5 px-5 py-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/communications/${message.id}`} className="link">
                  {CATEGORY_LABELS[message.category]}
                </Link>
                <MessageStatus status={message.status} />
              </div>
              <p className="text-xs text-muted-foreground">
                {message.author}, {formatDateTime(message.reviewed_at)}
                {!applicationId && message.reference_no !== null && `, ${formatReference(message.reference_no)}`}
              </p>
            </li>
          ))}
        </ul>
      )}
      {total > messages.length && (
        <p className="border-t px-5 py-3">
          <Link href={listHref("/communications", { q: customerName })} className="link">
            All {total} messages
          </Link>
        </p>
      )}
    </Section>
  );
}
