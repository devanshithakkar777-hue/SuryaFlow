import { Disclosure } from "@/components/disclosure";
import { Section } from "@/components/section";
import { Badge } from "@/components/ui/badge";
import { formatDateTime, todayInIndia } from "@/lib/format";
import { getMember } from "@/modules/identity/session";
import { TASK_STATUS_LABELS, UNFINISHED } from "@/modules/tasks/labels";
import { getEscalations } from "../queries";
import { EscalationForm } from "./escalation-form";

/** Hands an application to a named owner with a reason. Adds a task; changes no status or stage. */
export async function EscalationSection({ applicationId, canChange }: { applicationId: string; canChange: boolean }) {
  const [member, { past, owners }] = await Promise.all([getMember(), getEscalations(applicationId)]);
  const others = owners.filter((owner) => owner.id !== member?.id).map((owner) => ({ value: owner.id, label: owner.full_name }));
  const isOpen = past.some((entry) => entry.tasks && UNFINISHED.includes(entry.tasks.status));
  return (
    <Section id="escalation" title="Escalation" note="Changes no status">
      {past.length > 0 && (
        <ul className="divide-y">
          {past.map((entry) => (
            <li key={entry.id} className="space-y-1 px-5 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">To {entry.to?.full_name ?? "former member"}</p>
                {entry.tasks && (
                  <Badge variant={UNFINISHED.includes(entry.tasks.status) ? "warning" : "neutral"}>
                    {TASK_STATUS_LABELS[entry.tasks.status]}
                  </Badge>
                )}
              </div>
              <p className="break-words">{entry.reason}</p>
              {entry.tasks?.completion_note && <p className="break-words">Answer: {entry.tasks.completion_note}</p>}
              <p className="text-xs text-muted-foreground">
                By {entry.by?.full_name ?? "former member"}, {formatDateTime(entry.escalated_at)}
              </p>
            </li>
          ))}
        </ul>
      )}
      {canChange && !isOpen && others.length > 0 ? (
        <div className={past.length > 0 ? "border-t" : undefined}>
          <Disclosure label="Escalate to an owner">
            <EscalationForm applicationId={applicationId} owners={others} today={todayInIndia()} />
          </Disclosure>
        </div>
      ) : (
        past.length === 0 && (
          <p className="px-5 py-4 text-muted-foreground">
            {!canChange
              ? "This application was not escalated."
              : member?.role === "owner"
                ? "You are the owner, and there is no other owner to escalate to."
                : "There is no owner with access to escalate to."}
          </p>
        )
      )}
    </Section>
  );
}
