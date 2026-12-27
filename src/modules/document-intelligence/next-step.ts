import type { DocumentRow } from "./list";

export type DocumentStep = { tone: "danger" | "warning" | "neutral"; text: string; detail?: string };
const many = (count: number, one: string, more: string) => `${count} ${count === 1 ? one : more}`;

type Row = Pick<
  DocumentRow,
  | "review" | "processing" | "typed_by_hand" | "unreviewed_values" | "serious" | "other_problems" | "reviewer_name"
  | "file_removed"
>;

/** The one thing to know about a document in a list: what is wrong, or what a person has to do next. */
export function documentStep(row: Row): DocumentStep {
  const by = row.reviewer_name ? ` by ${row.reviewer_name}` : "";
  if (row.file_removed && row.review !== "superseded") return { tone: "neutral", text: "File removed", detail: "The record is kept" };
  if (row.review === "superseded") return { tone: "neutral", text: "Replaced by a newer copy" };
  if (row.review === "rejected") return { tone: "warning", text: `Rejected${by}`, detail: "Waiting for a new copy" };
  if (row.serious > 0) {
    return {
      tone: "danger",
      text: many(row.serious, "serious problem", "serious problems"),
      detail: row.review === "verified" ? "Found after it was verified" : "Correct the value or dismiss it with a reason",
    };
  }
  if (row.review === "verified") return { tone: "neutral", text: `Verified${by}` };
  if (row.processing === "failed") return { tone: "warning", text: "Reading failed", detail: "Read it again or type the values" };
  if (row.other_problems > 0) {
    return { tone: "warning", text: many(row.other_problems, "problem to check", "problems to check") };
  }
  if (row.processing === "processing") return { tone: "neutral", text: "AI is reading it now" };
  if (row.processing === "uploaded") return { tone: "neutral", text: "Not read yet", detail: "Read it or type the values" };
  if (row.processing === "extracted" && row.unreviewed_values > 0) {
    return {
      tone: "neutral",
      text: many(row.unreviewed_values, "value to check", "values to check"),
      detail: row.typed_by_hand ? "Typed by hand" : "Read by AI",
    };
  }
  return { tone: "neutral", text: "Ready for your decision" };
}

export type ReviewStep = { label: string; state: "done" | "now" | "later" };

/** The way of one document to a decision. Only a step whose work is really finished is marked as done. */
export function reviewSteps(document: {
  hasValues: boolean;
  reading: boolean;
  values: number;
  unreviewed: number;
  blocked: boolean;
  decided: boolean;
}): ReviewStep[] {
  const { hasValues, reading, values, unreviewed, blocked, decided } = document;
  const done = [hasValues, hasValues && unreviewed === 0, hasValues && !blocked, decided];
  const labels = [
    reading ? "AI is reading" : hasValues ? "Values ready" : "Read or type the values",
    hasValues ? `${values - unreviewed} of ${values} values checked` : "Check the values",
    !hasValues ? "Resolve problems" : blocked ? "Resolve serious problems" : "No serious problem open",
    decided ? "Decided" : "Verify or reject",
  ];
  const now = done.indexOf(false);
  return labels.map((label, index) => ({ label, state: done[index] ? "done" : index === now ? "now" : "later" }));
}
