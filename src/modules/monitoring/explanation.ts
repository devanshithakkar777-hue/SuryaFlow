/**
 * The explanation built by code. It always works, and stays on screen when an AI explanation is
 * unavailable or refused. It uses only what the conditions say, without names or notes.
 */
import type { Assessment, ConditionCode, Condition } from "./rules";

const PHRASES: Record<ConditionCode, (items: Condition[]) => string> = {
  official_deadline: (items) =>
    items.some((item) => item.label === "Official limit passed")
      ? "an official limit has passed"
      : "an official limit is near",
  blocked_task: (items) => count(items, "task is blocked", "tasks are blocked"),
  document_conflict: (items) =>
    count(items, "verified document no longer matches the application", "verified documents no longer match the application"),
  documents_unchecked: () => "verified documents have not been compared with the latest details",
  unresolved_finding: (items) =>
    count(items, "document has an unresolved serious problem", "documents have unresolved serious problems"),
  rejected_document: (items) =>
    count(items, "rejected document has not been replaced", "rejected documents have not been replaced"),
  overdue_task: (items) => count(items, "task is overdue", "tasks are overdue"),
  inactive_owner: () => "its owner no longer has access",
  unassigned_task: (items) => count(items, "task has nobody assigned", "tasks have nobody assigned"),
  internal_target: () => "it is behind our own target",
  inactive: () => "no progress has been recorded for a while",
  missing_evidence: () => "the current official stage has no evidence on file",
  missing_document: (items) => count(items, "required document is missing", "required documents are missing"),
  unverified_document: (items) =>
    count(items, "uploaded document has not been reviewed", "uploaded documents have not been reviewed"),
};

// One document can have several problems and still counts once.
function count(items: Condition[], one: string, many: string): string {
  const records = new Set(items.map((item) => (item.record.kind === "application" ? item.key : item.record.id))).size;
  return records === 1 ? `one ${one}` : `${records} ${many}`;
}

function join(parts: string[]): string {
  return parts.length < 2 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

function phrases(conditions: Condition[]): string[] {
  const byCode = new Map<ConditionCode, Condition[]>();
  for (const condition of conditions) byCode.set(condition.code, [...(byCode.get(condition.code) ?? []), condition]);
  return [...byCode].map(([code, items]) => PHRASES[code](items));
}

export function explain({ state, conditions }: Assessment): string {
  if (state === "on_track") return "No attention rule applies to this application.";
  if (state === "needs_attention") return `This application needs attention because ${join(phrases(conditions))}.`;
  const blocking = phrases(conditions.filter((condition) => condition.state === "blocked"));
  const others = phrases(conditions.filter((condition) => condition.state !== "blocked"));
  const first = `This application is blocked because ${join(blocking)}.`;
  return others.length > 0 ? `${first} Also, ${join(others)}.` : first;
}
