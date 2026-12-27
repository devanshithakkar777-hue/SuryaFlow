import { formatDate } from "@/lib/format";
import { assessCase, reasonSchema, type Condition, type ConditionCode, type Reason } from "@/modules/monitoring/rules";

// Which reasons exist, their words and their next action belong to modules/monitoring. This file only
// arranges them for a list row.
export const attentionReasonSchema = reasonSchema;
export type AttentionReason = Reason;

export type ReasonLine = { tone: "danger" | "warning" | "neutral"; label: string; text: string };
export type Priority = "urgent" | "high" | "normal";

const PRIORITY: Record<ConditionCode, Priority> = {
  official_deadline: "urgent",
  document_conflict: "urgent",
  blocked_task: "urgent",
  documents_unchecked: "urgent",
  unresolved_finding: "urgent",
  rejected_document: "urgent",
  overdue_task: "urgent",
  inactive_owner: "high",
  unassigned_task: "high",
  internal_target: "high",
  inactive: "high",
  missing_evidence: "high",
  missing_document: "normal",
  unverified_document: "normal",
};
const TONE = { urgent: "danger", high: "warning", normal: "neutral" } as const;

/** One line for each reason, most urgent first. Documents to collect or review share a line each. */
function toLines(conditions: Condition[]): ReasonLine[] {
  const lines: ReasonLine[] = [];
  for (const { code, label, text } of conditions) {
    const last = lines.at(-1);
    if (PRIORITY[code] === "normal" && last?.label === label) last.text += `; ${text}`;
    else lines.push({ tone: TONE[PRIORITY[code]], label, text });
  }
  return lines;
}

export function describeReasons(reasons: AttentionReason[], today: string): ReasonLine[] {
  return toLines(assessCase(reasons, { applicationId: "", today }).conditions);
}

export type AttentionSummary = {
  reasons: ReasonLine[];
  priority: Priority;
  nextStep: string;
  /** Opens the record the next step is about. */
  nextHref: string;
  /** Who the most urgent reason is waiting for, when a person is named on the record. */
  responsible: string | null;
};

/** What a list says about one application. `reasons` comes from attention_queue and is never empty. */
export function summariseAttention(
  reasons: AttentionReason[],
  context: { applicationId: string; today: string },
): AttentionSummary {
  const { conditions, nextAction } = assessCase(reasons, context);
  const lead = conditions.find((condition) => !condition.acknowledged);
  if (!lead || !nextAction) {
    // Someone has looked at every reason and chosen when to look again.
    const until = conditions.map((condition) => condition.acknowledged?.until ?? "").sort()[0];
    return {
      reasons: toLines(conditions),
      priority: "normal",
      nextStep: `Already noted. Look again on ${formatDate(until)}`,
      nextHref: `/applications/${context.applicationId}`,
      responsible: null,
    };
  }
  return {
    reasons: toLines(conditions),
    priority: PRIORITY[lead.code],
    nextStep: nextAction.label,
    nextHref: nextAction.href,
    responsible: lead.responsible?.name ?? null,
  };
}
