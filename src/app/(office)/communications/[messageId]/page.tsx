import { CircleCheck, Copy, PenLine, Send, TriangleAlert, Undo2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ActivityTimeline, TimelineItem } from "@/components/activity-timeline";
import { Disclosure } from "@/components/disclosure";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { formatDate, formatDateTime, formatReference, todayInIndia } from "@/lib/format";
import { CopyMessage } from "@/modules/communications/components/copy-message";
import { FollowUps } from "@/modules/communications/components/follow-ups";
import { MessageStatus } from "@/modules/communications/components/message-status";
import { RecordSentForm, WithdrawSentForm } from "@/modules/communications/components/sent-forms";
import { CATEGORY_LABELS, CHANNEL_LABELS, LANGUAGE_LABELS } from "@/modules/communications/labels";
import { firstName } from "@/modules/communications/facts";
import { composerHref, getMessage, type SavedMessage } from "@/modules/communications/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Message" };

export default async function MessagePage({ params }: { params: Promise<{ messageId: string }> }) {
  const member = await requireMember(OFFICE_ROLES);
  const { messageId } = await params;
  if (!z.uuid().safeParse(messageId).success) notFound();
  const message = await getMessage(messageId);
  if (!message) notFound();
  const isSent = message.status === "recorded_sent";
  const again = composerHref({
    applicationId: message.application_id ?? undefined,
    customerId: message.customer_id,
    category: message.category,
    language: message.language,
  });
  return (
    <>
      <PageHeader
        back={{ href: "/communications", label: "Messages" }}
        title={CATEGORY_LABELS[message.category]}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {message.customer_name}
            {message.application_id && message.reference_no !== null && (
              <Link href={`/applications/${message.application_id}`} className="link inline-flex min-h-6 items-center font-mono text-xs max-md:min-h-11">
                {formatReference(message.reference_no)}
              </Link>
            )}
            <MessageStatus status={message.status} />
          </span>
        }
        actions={
          <Button asChild variant="outline">
            <Link href={again}>
              <PenLine aria-hidden />
              Start a new draft
            </Link>
          </Button>
        }
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Section id="text" title="Reviewed message" note={LANGUAGE_LABELS[message.language]}>
          {!isSent && message.case_changed_since && (
            <p className="flex items-start gap-2 border-b bg-warning-surface px-5 py-3 text-warning">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              The application changed after this was reviewed. Check that it is still true, or start a new draft.
            </p>
          )}
          <p lang={message.language} className="max-w-prose px-5 py-4 leading-relaxed break-words whitespace-pre-wrap">
            {message.body}
          </p>
          <div className="border-t px-5 py-4">
            <CopyMessage messageId={message.id} body={message.body} />
          </div>
        </Section>
        <div className="min-w-0 space-y-6">
          <Section id="sent" title={isSent ? "Recorded as sent" : "After you send it"}>
            {isSent && message.channel && message.sent_on ? (
              <>
                <p className="px-5 py-4">
                  {CHANNEL_LABELS[message.channel]}, {formatDate(message.sent_on)}. This is what staff entered. SuryaFlow
                  cannot confirm that it was delivered or read.
                </p>
                <div className="border-t">
                  <Disclosure label="This entry is wrong">
                    <WithdrawSentForm messageId={message.id} />
                  </Disclosure>
                </div>
              </>
            ) : (
              <div className="p-5">
                <RecordSentForm
                  messageId={message.id}
                  reviewedOn={todayInIndia(new Date(message.reviewed_at))}
                  today={todayInIndia()}
                />
              </div>
            )}
          </Section>
          <FollowUps
            source="message"
            sourceId={message.id}
            applicationId={message.application_id}
            title={`Check whether ${firstName(message.customer_name)} replied`}
            memberId={member.id}
          />
          <Section id="history" title="History" note="Cannot be edited">
            <MessageHistory message={message} />
          </Section>
        </div>
      </div>
    </>
  );
}

const EVENT_LOOK = {
  copied: { icon: Copy, tone: "neutral" },
  recorded_sent: { icon: Send, tone: "success" },
  sent_withdrawn: { icon: Undo2, tone: "warning" },
} as const;

function describeEvent(event: SavedMessage["events"][number]): string {
  if (event.kind === "copied") return "copied the text";
  if (event.kind === "sent_withdrawn") return `corrected the sent entry: ${event.note}`;
  const channel = event.channel ? CHANNEL_LABELS[event.channel] : "";
  return `recorded it as sent, ${channel}${event.sent_on ? `, ${formatDate(event.sent_on)}` : ""}`;
}

function MessageHistory({ message }: { message: SavedMessage }) {
  const at = (value: string) => <time dateTime={value}>{formatDateTime(value)}</time>;
  return (
    <ActivityTimeline>
      {message.events.map((event) => (
        <TimelineItem key={event.id} {...EVENT_LOOK[event.kind]} meta={at(event.recorded_at)}>
          <span className="font-medium">{event.author}</span> {describeEvent(event)}
        </TimelineItem>
      ))}
      <TimelineItem icon={CircleCheck} tone="accent" meta={at(message.reviewed_at)}>
        <span className="font-medium">{message.author}</span> reviewed and saved the message
        {message.wording === "ai" && ", starting from wording suggested by AI"}
      </TimelineItem>
    </ActivityTimeline>
  );
}
