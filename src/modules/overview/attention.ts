import { z } from "zod";
import { formatDate } from "@/lib/format";

export const attentionReasonSchema = z.object({
  kind: z.enum([
    "official_deadline",
    "document_conflict",
    "blocked_task",
    "overdue_task",
    "internal_target",
    "inactive",
    "missing_document",
    "unverified_document",
  ]),
  detail: z.string(),
  due_on: z.string().nullable(),
});
export type AttentionReason = z.infer<typeof attentionReasonSchema>;

export type ReasonLine = { tone: "danger" | "warning" | "neutral"; label: string; text: string };

const day = (value: string | null) => (value ? formatDate(value) : "no date");

/** Turns reasons into short lines. Documents are grouped so one application stays readable. */
export function describeReasons(reasons: AttentionReason[], today: string): ReasonLine[] {
  const lines: ReasonLine[] = [];
  const documents = { missing_document: [] as string[], unverified_document: [] as string[] };

  for (const reason of reasons) {
    switch (reason.kind) {
      case "official_deadline": {
        const passed = reason.due_on !== null && reason.due_on < today;
        lines.push({
          tone: "danger",
          label: passed ? "Official limit passed" : "Official limit near",
          text: `${reason.detail}, ${day(reason.due_on)}`,
        });
        break;
      }
      case "document_conflict":
        lines.push({ tone: "danger", label: "Document problem", text: reason.detail });
        break;
      case "blocked_task":
        lines.push({ tone: "danger", label: "Task blocked", text: reason.detail });
        break;
      case "overdue_task":
        lines.push({ tone: "danger", label: "Task overdue", text: `${reason.detail}, due ${day(reason.due_on)}` });
        break;
      case "internal_target":
        lines.push({ tone: "warning", label: "Behind our target", text: `${reason.detail}, ${day(reason.due_on)}` });
        break;
      case "inactive":
        lines.push({ tone: "warning", label: "No progress", text: reason.detail });
        break;
      default:
        documents[reason.kind].push(reason.detail);
    }
  }
  if (documents.missing_document.length > 0) {
    lines.push({ tone: "neutral", label: "Missing", text: documents.missing_document.join("; ") });
  }
  if (documents.unverified_document.length > 0) {
    lines.push({ tone: "neutral", label: "To review", text: documents.unverified_document.join("; ") });
  }
  return lines;
}

export type Priority = "urgent" | "high" | "normal";
type Guidance = { priority: Priority; nextStep: string };

const GUIDANCE: Record<AttentionReason["kind"], Guidance> = {
  official_deadline: { priority: "urgent", nextStep: "Complete the stage, or record it if it is done" },
  document_conflict: { priority: "urgent", nextStep: "Correct the application or reopen the document" },
  blocked_task: { priority: "urgent", nextStep: "Resolve what is blocking the task" },
  overdue_task: { priority: "urgent", nextStep: "Finish the task or change its date" },
  internal_target: { priority: "high", nextStep: "Follow up on the stage" },
  inactive: { priority: "high", nextStep: "Follow up, then record what happened" },
  missing_document: { priority: "normal", nextStep: "Ask the customer for the document" },
  unverified_document: { priority: "normal", nextStep: "Review the document" },
};

/** Fixed advice for the most urgent reason. The database lists the reasons in that order. */
export function guidanceFor(reasons: AttentionReason[]): Guidance {
  return GUIDANCE[reasons[0].kind];
}
