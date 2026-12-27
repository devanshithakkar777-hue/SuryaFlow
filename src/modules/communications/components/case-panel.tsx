import { Phone } from "lucide-react";
import Link from "next/link";
import { Section } from "@/components/section";
import { formatDate, formatReference } from "@/lib/format";
import { StatusBadge } from "@/modules/applications/components/status-badge";
import { ACTOR_LABELS } from "@/modules/applications/labels";
import { ReasonList } from "@/modules/overview/components/reason-list";
import type { MessageContext } from "../queries";

/** What staff need to know before they write. The internal part never reaches a template. */
export function CasePanel({ context }: { context: MessageContext }) {
  const { customer, application, facts } = context;
  const state = facts.application;
  const rejected = application?.documents.filter((document) => document.status === "rejected") ?? [];
  const rows: [label: string, value: React.ReactNode][] = state
    ? [
        ["Current stage", state.stage.label],
        ["Reached on", state.stage.reachedOn ? formatDate(state.stage.reachedOn) : "Not recorded"],
        ["Next step", state.next ? `${state.next.label} (${ACTOR_LABELS[state.next.actor]})` : "None"],
        ["Missing", state.documentsMissing.join(", ") || "Nothing at this stage"],
        ["Rejected", state.documentsToReplace.join(", ") || "None"],
        ["Being checked", state.documentsInReview.join(", ") || "None"],
      ]
    : [];
  return (
    <>
      <Section id="case" title="Current state">
        <div className="space-y-1.5 border-b px-5 py-4">
          <Link href={`/customers/${customer.id}`} className="link">
            {customer.fullName}
          </Link>
          <p className="flex items-center gap-1.5 text-muted-foreground">
            <Phone className="size-3.5" aria-hidden />
            <span className="font-mono text-xs">{customer.phone}</span>
          </p>
          {application && (
            <p className="flex flex-wrap items-center gap-2">
              <Link href={`/applications/${application.id}`} className="link font-mono text-xs">
                {formatReference(application.reference_no)}
              </Link>
              <StatusBadge status={application.status} />
            </p>
          )}
        </div>
        {state ? (
          <dl className="space-y-3 px-5 py-4">
            {rows.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-2">
                <dt className="text-muted-foreground">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="px-5 py-4 text-muted-foreground">This message is not about an application.</p>
        )}
      </Section>
      {application && (application.reasons.length > 0 || application.status_reason || rejected.length > 0) && (
        <Section id="internal" title="Internal, not for the customer">
          <div className="space-y-3 px-5 py-4">
            {application.reasons.length > 0 && <ReasonList reasons={application.reasons} />}
            {application.status_reason && (
              <p>
                <span className="text-muted-foreground">Status reason: </span>
                {application.status_reason}
              </p>
            )}
            {rejected.map((document) => (
              <p key={document.id}>
                <span className="text-muted-foreground">{document.document_types.label} rejected: </span>
                {document.rejection_reason}
              </p>
            ))}
          </div>
        </Section>
      )}
    </>
  );
}
