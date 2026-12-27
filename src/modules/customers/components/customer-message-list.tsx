import { MessageSquareText, PenLine } from "lucide-react";
import Link from "next/link";
import { DataCell, DataRow, DataTable, RowArrow, RowLink } from "@/components/data-table";
import { Pager } from "@/components/pager";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { formatDate, formatReference } from "@/lib/format";
import { MessageStatus } from "@/modules/communications/components/message-status";
import { CATEGORY_LABELS, CHANNEL_LABELS, LANGUAGE_LABELS } from "@/modules/communications/labels";
import { composerHref, listMessages } from "@/modules/communications/queries";

const PAGE_SIZE = 20;

type Props = { customerId: string; page: number; hrefFor: (page: number) => string };

/** Every message prepared for this customer, with who checked it and how it was sent. */
export async function CustomerMessageList({ customerId, page, hrefFor }: Props) {
  const { messages, total } = await listMessages({ customerId, page, pageSize: PAGE_SIZE });
  return (
    <Section
      id="messages"
      title="Messages to the customer"
      action={
        <Button asChild variant="outline" size="sm">
          <Link href={composerHref({ customerId })}>
            <PenLine aria-hidden />
            Write a message
          </Link>
        </Button>
      }
    >
      {messages.length === 0 ? (
        <EmptyState icon={MessageSquareText} title={total > 0 ? "Nothing on this page" : "No messages yet"}>
          Drafts are written from the recorded facts. You check, copy and send them yourself.
        </EmptyState>
      ) : (
        <DataTable columns={["Message", "Application", "Checked by", "Sent", "Status"]}>
          {messages.map((message) => (
            <DataRow key={message.id}>
              <DataCell>
                <RowLink href={`/communications/${message.id}`}>{CATEGORY_LABELS[message.category]}</RowLink>
                <span className="block text-xs text-muted-foreground">{LANGUAGE_LABELS[message.language]}</span>
              </DataCell>
              <DataCell className="font-mono text-xs">
                {message.reference_no === null ? "None" : formatReference(message.reference_no)}
              </DataCell>
              <DataCell>
                {message.author}
                <span className="block text-xs text-muted-foreground">{formatDate(message.reviewed_at)}</span>
              </DataCell>
              <DataCell className="text-muted-foreground">
                {message.sent_on
                  ? `${formatDate(message.sent_on)}${message.channel ? `, ${CHANNEL_LABELS[message.channel]}` : ""}`
                  : "Not recorded"}
              </DataCell>
              <DataCell>
                <MessageStatus status={message.status} />
              </DataCell>
              <RowArrow />
            </DataRow>
          ))}
        </DataTable>
      )}
      <Pager page={page} pageSize={PAGE_SIZE} total={total} hrefFor={hrefFor} />
    </Section>
  );
}
