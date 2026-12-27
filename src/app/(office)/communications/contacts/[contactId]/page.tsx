import { PenLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { DetailList } from "@/components/detail-list";
import { Disclosure } from "@/components/disclosure";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatReference } from "@/lib/format";
import { WithdrawContactForm } from "@/modules/communications/components/contact-form";
import { contactTime } from "@/modules/communications/components/contact-item";
import { FollowUps } from "@/modules/communications/components/follow-ups";
import { getContact } from "@/modules/communications/contacts";
import { firstName } from "@/modules/communications/facts";
import { CONTACT_CHANNEL_LABELS, CONTACT_TOPIC_LABELS } from "@/modules/communications/labels";
import { composerHref } from "@/modules/communications/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Contact from a customer" };

export default async function ContactPage({ params }: { params: Promise<{ contactId: string }> }) {
  const member = await requireMember(OFFICE_ROLES);
  const { contactId } = await params;
  const contact = z.uuid().safeParse(contactId).success ? await getContact(contactId) : null;
  if (!contact) notFound();
  const target = { applicationId: contact.application_id ?? undefined, customerId: contact.customer_id };
  return (
    <>
      <PageHeader
        back={{ href: "/communications/contacts", label: "Contact from customers" }}
        title={CONTACT_TOPIC_LABELS[contact.topic]}
        description={`${CONTACT_CHANNEL_LABELS[contact.channel]} from ${contact.contact_name ?? contact.customer_name}, ${contactTime(contact)}`}
        actions={
          <Button asChild variant="outline">
            <Link href={composerHref(target)}>
              <PenLine aria-hidden />
              Write a message
            </Link>
          </Button>
        }
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Section id="summary" title="What they asked or told us">
          {contact.withdrawn_at && (
            <p className="border-b bg-warning-surface px-5 py-3 text-warning">
              Marked as wrong by {contact.withdrawn_by_name}, {formatDateTime(contact.withdrawn_at)}:{" "}
              {contact.withdrawn_reason}
            </p>
          )}
          <p className="max-w-prose px-5 py-4 leading-relaxed break-words whitespace-pre-wrap">{contact.summary}</p>
          {!contact.withdrawn_at && (
            <div className="border-t">
              <Disclosure label="This entry is wrong">
                <WithdrawContactForm contactId={contact.id} />
              </Disclosure>
            </div>
          )}
        </Section>
        <div className="min-w-0 space-y-6">
          <Section id="facts" title="Details">
            <DetailList
              items={[
                [
                  "Customer",
                  <Link key="customer" href={`/customers/${contact.customer_id}`} className="link">
                    {contact.customer_name}
                  </Link>,
                ],
                [
                  "Application",
                  contact.application_id && contact.reference_no !== null ? (
                    <Link key="application" href={`/applications/${contact.application_id}`} className="link">
                      {formatReference(contact.reference_no)}
                    </Link>
                  ) : (
                    "None"
                  ),
                ],
                ["Noted by", `${contact.recorded_by_name}, ${formatDateTime(contact.recorded_at)}`],
              ]}
            />
          </Section>
          {!contact.withdrawn_at && (
            <FollowUps
              source="contact"
              sourceId={contact.id}
              applicationId={contact.application_id}
              title={`Get back to ${firstName(contact.customer_name)}`}
              memberId={member.id}
            />
          )}
        </div>
      </div>
    </>
  );
}
