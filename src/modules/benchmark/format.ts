import { DOCUMENT_LABELS, FIELD_LABELS } from "@/modules/document-intelligence/checks";
import type { Detection } from "./scoring";
import type { TimeSaving } from "./analysis";

export const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
export const percent = (part: number, whole: number) => (whole === 0 ? "None" : `${((100 * part) / whole).toFixed(1)}%`);
/** Always with the counts, because the sample is small. */
export const share = (part: number, whole: number) =>
  whole === 0 ? "Nothing to count" : `${part} of ${whole} (${percent(part, whole)})`;
export const usd = (value: number | null) => (value === null ? null : `USD ${value.toFixed(4)}`);

export const recall = (detection: Pick<Detection, "found" | "missed">) =>
  share(detection.found, detection.found + detection.missed);
export const precision = (detection: Pick<Detection, "found" | "incorrect">) =>
  share(detection.found, detection.found + detection.incorrect);

/** "12.0 s per case (25.0%)", or the same as extra time when AI help was slower. */
export function describeSaving({ savedMs, share: part }: TimeSaving): string {
  const amount = `${seconds(Math.abs(savedMs))} per case (${Math.abs(100 * part).toFixed(1)}%)`;
  return savedMs < 0 ? `None: AI help took ${amount} longer` : amount;
}
export const describeRange = ({ range }: TimeSaving) =>
  range ? `${seconds(range.lowMs)} to ${seconds(range.highMs)}` : null;

export const documentLabel = (type: string) => (DOCUMENT_LABELS as Record<string, string>)[type] ?? type;
/** Reads document.field or problem_code:document as words. */
export function subjectLabel(subject: string): string {
  if (subject.includes(":")) {
    const [code, type] = subject.split(":");
    return `${documentLabel(type)}: ${code.replaceAll("_", " ")}`;
  }
  const [type, field] = subject.split(".");
  return `${documentLabel(type)}: ${(FIELD_LABELS as Record<string, string>)[field] ?? field}`;
}
