import { attentionReasons, checkCase, type CaseDocument, type RuleFinding } from "@/modules/document-intelligence/checks";
import { FIELDS_BY_TYPE } from "@/modules/document-intelligence/extraction-contract";
import type { DocumentModel, ExtractionErrorCode } from "@/modules/document-intelligence/model";
import { extractDocument } from "@/modules/document-intelligence/pipeline";
import { readCaseFile, type BenchmarkCase } from "./dataset";
import type { Submission } from "./scoring";

export type CaseRun = {
  submission: Submission;
  findings: RuleFinding[];
  /** Fields worth a closer look, as document.field. */
  attention: Record<string, string[]>;
  documents: { type: string; ms: number; error: ExtractionErrorCode | null }[];
  ms: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number | null;
};

/** Runs one benchmark case through the same extraction and checks as the product. */
export async function runCase(model: DocumentModel, item: BenchmarkCase, today: string): Promise<CaseRun> {
  const startedAt = performance.now();
  const outcomes = await Promise.all(
    item.documents.map(async ({ type, file }) => ({
      type,
      outcome: await extractDocument(model, await readCaseFile(file)),
    })),
  );

  const documents: CaseDocument[] = [];
  const fields: Submission["fields"] = {};
  const attention: CaseRun["attention"] = {};
  for (const { type, outcome } of outcomes) {
    fields[type] = Object.fromEntries(FIELDS_BY_TYPE[type].map((key) => [key, null]));
    if (!outcome.ok) continue;
    const values = Object.fromEntries(outcome.fields.map((field) => [field.field_key, field.ai_value]));
    documents.push({
      type,
      detectedType: outcome.detectedType,
      legibility: outcome.safeOutput.legibility,
      values,
    });
    if (outcome.detectedType !== type) continue;
    fields[type] = values;
    for (const field of outcome.fields) {
      const reasons = attentionReasons(field);
      if (reasons.length > 0) attention[`${type}.${field.field_key}`] = reasons;
    }
  }

  // A document that could not be read is still uploaded, so it is not reported as missing.
  const uploaded = new Set<string>(item.documents.map((document) => document.type));
  const findings = checkCase(item.record, documents, today).filter(
    (finding) => finding.code !== "missing_document" || !uploaded.has(finding.documentType),
  );
  const costs = outcomes.map(({ outcome }) => outcome.usage.costUsd);
  return {
    submission: {
      fields,
      findings: [...new Set(findings.map((finding) => `${finding.code}:${finding.documentType}`))],
    },
    findings,
    attention,
    documents: outcomes.map(({ type, outcome }) => ({
      type,
      ms: outcome.usage.durationMs,
      error: outcome.ok ? null : outcome.error.code,
    })),
    ms: Math.round(performance.now() - startedAt),
    inputTokens: outcomes.reduce((sum, { outcome }) => sum + outcome.usage.inputTokens, 0),
    outputTokens: outcomes.reduce((sum, { outcome }) => sum + outcome.usage.outputTokens, 0),
    costUsd: costs.some((cost) => cost === null) ? null : costs.reduce<number>((sum, cost) => sum + (cost ?? 0), 0),
  };
}
