import { FIELD_LABELS } from "./checks";
import type { FieldKey } from "./extraction-contract";
import { describeExtractionError } from "./model";

/** A reading still marked as running after this long has been abandoned. The database uses the same limit. */
const ABANDONED_MS = 2 * 60 * 1000;
export const isReading = (run: { status: string; started_at: string } | undefined, now = Date.now()) =>
  run?.status === "running" && now - Date.parse(run.started_at) < ABANDONED_MS;

export type HistoryEvent = {
  at: string;
  /** null when the software acted. */
  actorId: string | null;
  text: string;
  detail?: string;
  kind: "file" | "ai" | "value" | "verified" | "rejected" | "reopened" | "problem" | "removed";
};

type HistoryRun = {
  status: string;
  provider: string;
  model: string;
  started_at: string;
  error_code: string | null;
  requested_by: string | null;
  extracted_fields: {
    field_key: string;
    ai_value: string | null;
    final_value: string | null;
    review: string;
    reviewed_by: string | null;
    reviewed_at: string | null;
  }[];
};
type DocumentChange = { at: string; actor_id: string | null; before: unknown; after: unknown };
type HistoryFinding = {
  status: string;
  message: string;
  resolution_note: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
};

const textOf = (row: unknown, key: string): string | undefined => {
  const value = (row as Record<string, unknown> | null)?.[key];
  return typeof value === "string" ? value : undefined;
};

type Reasons = Partial<Record<"rejection_reason" | "reopen_reason", string>>;

function decisionOf({ before, after }: DocumentChange, reasons: Reasons): Pick<HistoryEvent, "text" | "detail" | "kind"> | null {
  // Removing the file of an open review also closes it. That is one event, not two.
  const removal = textOf(after, "file_removal_reason");
  if (removal) return { kind: "removed", text: "File removed", detail: removal };
  switch (textOf(after, "status")) {
    case "verified":
      return { kind: "verified", text: "Verified" };
    case "rejected":
      return { kind: "rejected", text: "Rejected", detail: reasons.rejection_reason };
    case "superseded":
      return { kind: "file", text: "Replaced by a newer copy" };
    case "pending_review":
      return textOf(before, "status") ? { kind: "reopened", text: "Review reopened", detail: reasons.reopen_reason } : null;
    default:
      return null;
  }
}

/** What happened to one document, newest first, from records that nobody can edit away. */
export function documentHistory(document: {
  uploaded_at: string;
  uploaded_by: string;
  replace_reason?: string | null;
  runs: readonly HistoryRun[];
  changes: readonly DocumentChange[];
  findings: readonly HistoryFinding[];
}): HistoryEvent[] {
  const events: HistoryEvent[] = [
    {
      at: document.uploaded_at,
      actorId: document.uploaded_by,
      kind: "file",
      text: document.replace_reason ? "Uploaded to replace a verified copy" : "Uploaded",
      detail: document.replace_reason ?? undefined,
    },
  ];

  for (const run of document.runs) {
    const base = { at: run.started_at, actorId: run.requested_by };
    if (run.provider === "manual") events.push({ ...base, kind: "value", text: "Values opened for typing by hand" });
    else if (run.status === "failed") {
      events.push({ ...base, kind: "ai", text: `AI reading failed (${run.model})`, detail: describeExtractionError(run.error_code) });
    } else {
      events.push({ ...base, kind: "ai", text: `${run.status === "succeeded" ? "Read" : "Reading started"} by AI (${run.model})` });
    }

    for (const field of run.extracted_fields) {
      if (!field.reviewed_at || field.review === "accepted" || field.review === "pending") continue;
      const label = FIELD_LABELS[field.field_key as FieldKey] ?? field.field_key;
      const change = `“${field.ai_value ?? "empty"}” to “${field.final_value ?? "empty"}”`;
      events.push({
        at: field.reviewed_at,
        actorId: field.reviewed_by,
        kind: "value",
        text: run.provider === "manual" ? `${label} typed` : field.review === "corrected" ? `${label} corrected` : `${label} marked as not on the document`,
        detail: run.provider === "manual" || field.review !== "corrected" ? undefined : change,
      });
    }
    const accepted = run.extracted_fields.filter((field) => field.review === "accepted" && field.reviewed_at);
    for (const [actorId, fields] of Map.groupBy(accepted, (field) => field.reviewed_by)) {
      const at = fields.map((field) => field.reviewed_at!).sort().at(-1)!;
      events.push({ at, actorId, kind: "value", text: `${fields.length} ${fields.length === 1 ? "value" : "values"} accepted as read` });
    }
  }

  // A change lists only what differs, so a reason given twice in a row is remembered from before.
  const reasons: Reasons = {};
  for (const change of [...document.changes].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    for (const key of ["rejection_reason", "reopen_reason"] as const) {
      if (change.after && key in (change.after as object)) reasons[key] = textOf(change.after, key);
    }
    const decision = decisionOf(change, reasons);
    if (decision) events.push({ at: change.at, actorId: change.actor_id, ...decision });
  }
  for (const finding of document.findings) {
    if (!finding.resolved_at || finding.status === "open") continue;
    events.push({
      at: finding.resolved_at,
      actorId: finding.resolved_by,
      kind: "problem",
      text: finding.status === "dismissed" ? "Problem dismissed" : "Problem confirmed",
      detail: finding.resolution_note ? `${finding.message} Reason: ${finding.resolution_note}` : finding.message,
    });
  }
  return events.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
