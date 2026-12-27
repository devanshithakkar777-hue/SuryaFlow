import { Disclosure } from "@/components/disclosure";
import { Section } from "@/components/section";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";
import { SOURCE_LABELS } from "@/modules/applications/labels";
import { LOAN_EVENT_LABELS, loanDeadlines, type LoanDeadline, type LoanEventKind } from "../loan";
import { getLoan } from "../queries";
import { LOAN_EVENT_KINDS, LOAN_SOURCES } from "../schemas";
import { LoanDateForm, TakeBackForm } from "./loan-forms";

type Props = {
  applicationId: string;
  financing: string;
  /** An owner or coordinator, while the application is open or on hold. */
  canRecord: boolean;
  today: string;
};

/** The dates of the customer's bank loan and the limits that run from them. Nothing for other cases. */
export async function LoanSection({ applicationId, financing, canRecord, today }: Props) {
  if (financing !== "loan") return null;
  const { steps, dates, events } = await getLoan(applicationId);
  const current: [LoanEventKind, string | null | undefined][] = [
    ["applied", dates?.applied_on],
    ["approved", dates?.approved_on],
    ["rejected", dates?.rejected_on],
    ["first_payment", dates?.first_payment_on],
  ];
  const recorded = current.filter((entry): entry is [LoanEventKind, string] => Boolean(entry[1]));
  const deadlines = loanDeadlines(steps, today);

  return (
    <Section id="loan" title="Loan and its limits" note="Recorded by staff">
      {dates?.rejected_on && (
        <p className="border-b bg-warning-surface px-5 py-3 text-warning">
          The bank rejected the loan on {formatDate(dates.rejected_on)}. Under the scheme rules the portal archives such an
          application. Check the portal, and agree with the customer how to go on.
        </p>
      )}
      {deadlines.length === 0 ? (
        <p className="px-5 py-4 text-muted-foreground">No loan limits are recorded for this version of the scheme rules.</p>
      ) : (
        <ol className="divide-y">
          {deadlines.map((deadline) => (
            <DeadlineRow key={deadline.code} deadline={deadline} />
          ))}
        </ol>
      )}
      {canRecord && (
        <div className="border-t">
          <Disclosure label="Record a loan date">
            <LoanDateForm
              applicationId={applicationId}
              today={today}
              kinds={LOAN_EVENT_KINDS.map((value) => ({ value, label: LOAN_EVENT_LABELS[value] }))}
              sources={LOAN_SOURCES.map((value) => ({ value, label: SOURCE_LABELS[value] }))}
            />
          </Disclosure>
        </div>
      )}
      {events.length > 0 && (
        <div className="border-t">
          <Disclosure label={`Recorded dates (${recorded.length})`}>
            <ul className="space-y-3">
              {events.map((event) => (
                <li key={event.id}>
                  <p>
                    {LOAN_EVENT_LABELS[event.kind as LoanEventKind]}
                    {event.occurred_on ? `: ${formatDate(event.occurred_on)}` : ": date taken back"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {event.profiles?.full_name ?? "Former member"}, {formatDate(event.recorded_at)}
                    {event.occurred_on && `. ${SOURCE_LABELS[event.source]}`}
                    {event.note && `. ${event.note}`}
                  </p>
                </li>
              ))}
            </ul>
            {canRecord && recorded.length > 0 && (
              <div className="mt-4 space-y-3 border-t pt-4">
                {recorded.map(([kind]) => (
                  <details key={kind}>
                    <summary className="focus-ring inline-flex min-h-11 cursor-pointer items-center rounded-sm font-medium text-primary hover:underline md:min-h-0">
                      Take back “{LOAN_EVENT_LABELS[kind]}”
                    </summary>
                    <div className="pt-2">
                      <TakeBackForm applicationId={applicationId} kind={kind} />
                    </div>
                  </details>
                ))}
              </div>
            )}
          </Disclosure>
        </div>
      )}
    </Section>
  );
}

function DeadlineRow({ deadline }: { deadline: LoanDeadline }) {
  const { state, officialDue, ourTarget, doneOn } = deadline;
  return (
    <li className="px-5 py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="font-medium">{deadline.label}</p>
        {state === "done" &&
          (doneOn ? (
            <Badge variant="success">Done {formatDate(doneOn)}</Badge>
          ) : (
            <Badge variant="neutral">Passed, date not recorded</Badge>
          ))}
        {state === "passed" && (
          <Badge variant={officialDue ? "danger" : "warning"}>{officialDue ? "Official limit passed" : "Behind our target"}</Badge>
        )}
        {state === "running" && (
          <Badge variant="neutral">{officialDue ? `Official limit ${formatDate(officialDue)}` : `Our target ${formatDate(ourTarget!)}`}</Badge>
        )}
        {state === "not_started" && <Badge variant="neutral">Not running yet</Badge>}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {state === "not_started" && `Starts with ${deadline.startsWith}. `}
        {state === "passed" && `Limit was ${formatDate((officialDue ?? ourTarget)!)}. `}
        {(state === "running" || state === "passed") && officialDue && ourTarget && `Our own target: ${formatDate(ourTarget)}. `}
        {deadline.source}
      </p>
    </li>
  );
}
