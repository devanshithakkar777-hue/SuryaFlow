import { MessageSquareText, PenLine, PhoneIncoming } from "lucide-react";
import Link from "next/link";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatReference } from "@/lib/format";
import { listHref } from "@/lib/search-params";
import { contactHref, listContacts } from "../contacts";
import { CATEGORY_LABELS } from "../labels";
import { composerHref, listMessages } from "../queries";
import { ContactItem } from "./contact-item";
import { MessageStatus } from "./message-status";

type Props = { customerId: string; customerName: string; applicationId?: string };

/** The latest messages to and contact from one customer, or about one application, with the way to add more. */
export function CustomerMessages(props: Props) {
  return (
    <>
      <MessagesSent {...props} />
      <ContactReceived {...props} />
    </>
  );
}

async function ContactReceived({ customerId, customerName, applicationId }: Props) {
  const { contacts, total } = await listContacts({ customerId, applicationId, pageSize: 3 });
  return (
    <Section
      foldOnPhone
      id="customer-contact"
      title="Contact from the customer"
      action={
        <Button asChild variant="outline" size="sm">
          <Link href={contactHref({ applicationId, customerId })}>
            <PhoneIncoming aria-hidden />
            Log contact
          </Link>
        </Button>
      }
    >
      {contacts.length === 0 ? (
        <EmptyState icon={PhoneIncoming} title="No contact logged yet">
          Note a call, visit or message from the customer, so the next person knows what was said.
        </EmptyState>
      ) : (
        <ul className="divide-y">
          {contacts.map((contact) => (
            <ContactItem key={contact.id} contact={contact} showReference={!applicationId} />
          ))}
        </ul>
      )}
      {total > contacts.length && (
        <p className="border-t px-5 py-3">
          <Link href={listHref("/communications/contacts", { q: customerName })} className="link">
            All {total} contact entries
          </Link>
        </p>
      )}
    </Section>
  );
}

async function MessagesSent({ customerId, customerName, applicationId }: Props) {
  const { messages, total } = await listMessages({ customerId, applicationId, pageSize: 3 });
  return (
    <Section
      foldOnPhone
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
