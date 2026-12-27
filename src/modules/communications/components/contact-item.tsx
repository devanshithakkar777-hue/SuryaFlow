import Link from "next/link";
import { formatDate, formatReference } from "@/lib/format";
import type { ContactRow } from "../contacts";
import { CONTACT_CHANNEL_LABELS, CONTACT_TOPIC_LABELS } from "../labels";

/** The day of a contact, with its time when staff noted it. */
export const contactTime = (contact: ContactRow) =>
  `${formatDate(contact.contacted_on)}${contact.contacted_at ? `, ${contact.contacted_at.slice(0, 5)}` : ""}`;

/** One contact entry in a short list. */
export function ContactItem({ contact, showReference }: { contact: ContactRow; showReference: boolean }) {
  return (
    <li className="space-y-1.5 px-5 py-3.5">
      <Link href={`/communications/contacts/${contact.id}`} className="link">
        {CONTACT_CHANNEL_LABELS[contact.channel]}: {CONTACT_TOPIC_LABELS[contact.topic].toLowerCase()}
      </Link>
      {contact.withdrawn_at ? (
        <p className="text-muted-foreground">Marked as wrong</p>
      ) : (
        <p className="line-clamp-2 break-words">{contact.summary}</p>
      )}
      <p className="text-xs text-muted-foreground">
        {contact.contact_name ?? contact.customer_name}, {contactTime(contact)}
        {showReference && contact.reference_no !== null && `, ${formatReference(contact.reference_no)}`}
      </p>
    </li>
  );
}
