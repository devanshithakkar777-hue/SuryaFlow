import { z } from "zod";
import { parseIsoDate } from "@/modules/document-intelligence/checks";
import type { BenchmarkCase } from "./dataset";

export const submissionSchema = z.object({
  /** Document type, then field, then value. An empty value means "not on the document". */
  fields: z.record(z.string(), z.record(z.string(), z.string().max(400).nullable())),
  /** Problems reported, as code:document. */
  findings: z.array(z.string().max(80)).max(60),
});
export type Submission = z.infer<typeof submissionSchema>;

/** Ignores case, spacing, punctuation and number padding, so only real differences count. */
export function normaliseValue(field: string, value: string | null | undefined): string {
  const text = value?.trim() ?? "";
  if (!text) return "";
  if (field === "sanctioned_load_kw") {
    const number = Number.parseFloat(text);
    return Number.isNaN(number) ? text.toLowerCase() : String(number);
  }
  if (field === "bill_date") {
    if (parseIsoDate(text)) return text;
    const parts = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4})$/.exec(text);
    return parts ? `${parts[3]}-${parts[2].padStart(2, "0")}-${parts[1].padStart(2, "0")}` : text.toLowerCase();
  }
  return text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
}

export type FieldScore = { document: string; field: string; expected: string | null; actual: string | null; correct: boolean };
export type CaseScore = {
  fields: FieldScore[];
  found: string[];
  missed: string[];
  incorrect: string[];
};

export function scoreCase(truth: BenchmarkCase, submission: Submission): CaseScore {
  const fields = truth.documents.flatMap((document) =>
    Object.entries(document.fields ?? {}).map(([field, expected]): FieldScore => {
      const actual = submission.fields[document.type]?.[field]?.trim() || null;
      return {
        document: document.type,
        field,
        expected,
        actual,
        correct: normaliseValue(field, actual) === normaliseValue(field, expected),
      };
    }),
  );
  const reported = new Set(submission.findings);
  return {
    fields,
    found: truth.findings.filter((finding) => reported.has(finding)),
    missed: truth.findings.filter((finding) => !reported.has(finding)),
    incorrect: [...reported].filter((finding) => !truth.findings.includes(finding)),
  };
}

export type Detection = {
  found: number;
  missed: number;
  incorrect: number;
  /** null when nothing was reported or nothing was there to find. */
  precision: number | null;
  recall: number | null;
};
export type Totals = {
  cases: number;
  fieldsCorrect: number;
  fieldsTotal: number;
  findings: Detection;
  missingDocuments: Detection;
};

function detection(scores: readonly CaseScore[], include: (finding: string) => boolean): Detection {
  const count = (pick: "found" | "missed" | "incorrect") =>
    scores.reduce((sum, score) => sum + score[pick].filter(include).length, 0);
  const [found, missed, incorrect] = [count("found"), count("missed"), count("incorrect")];
  return {
    found,
    missed,
    incorrect,
    precision: found + incorrect > 0 ? found / (found + incorrect) : null,
    recall: found + missed > 0 ? found / (found + missed) : null,
  };
}

export function totalScores(scores: readonly CaseScore[]): Totals {
  const fields = scores.flatMap((score) => score.fields);
  return {
    cases: scores.length,
    fieldsCorrect: fields.filter((field) => field.correct).length,
    fieldsTotal: fields.length,
    findings: detection(scores, () => true),
    missingDocuments: detection(scores, (finding) => finding.startsWith("missing_document:")),
  };
}

/** What the reviewer changed after the AI: one per field value and one per finding. */
export function countCorrections(ai: Submission, final: Submission): { fields: number; findings: number } {
  let fields = 0;
  for (const type of new Set([...Object.keys(ai.fields), ...Object.keys(final.fields)])) {
    const before = ai.fields[type] ?? {};
    const after = final.fields[type] ?? {};
    for (const field of new Set([...Object.keys(before), ...Object.keys(after)])) {
      if (normaliseValue(field, before[field]) !== normaliseValue(field, after[field])) fields += 1;
    }
  }
  const before = new Set(ai.findings);
  const after = new Set(final.findings);
  return { fields, findings: before.symmetricDifference(after).size };
}
