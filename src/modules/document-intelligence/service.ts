import "server-only";
import { isDocumentPath } from "@/lib/document-path";
import { todayInIndia } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { AiRefusal } from "@/modules/ai-history/refusal";
import { checkCase, type ApplicationRecord, type CaseDocument, type FieldValues } from "./checks";
import { configuredModel } from "./configured-model";
import { CONTRACT_VERSION, EXTRACTABLE_TYPES, type ExtractableType } from "./extraction-contract";
import { ExtractionError, type ExtractionErrorCode } from "./model";
import { extractDocument } from "./pipeline";
import { PROMPT_VERSION } from "./prompt";
import { safeCause } from "./safe-log";

export function isExtractable(type: string): type is ExtractableType {
  return (EXTRACTABLE_TYPES as readonly string[]).includes(type);
}

/** The value to rely on: a person's decision when there is one, otherwise the AI's reading. */
export function effectiveValue(field: { review: string; ai_value: string | null; final_value: string | null }) {
  return field.review === "pending" ? field.ai_value : field.final_value;
}

type StoredApplication = {
  consumer_number: string;
  site_pincode: string;
  utility_code: string;
  customers: { full_name: string };
  utilities: { name: string };
};
type StoredDocument = {
  id: string;
  document_type: string;
  extraction_runs: {
    id: string;
    detected_type: string | null;
    raw_output: unknown;
    extracted_fields: { field_key: string; review: string; ai_value: string | null; final_value: string | null }[];
  }[];
};

export const toRecord = (application: StoredApplication): ApplicationRecord => ({
  customerName: application.customers.full_name,
  consumerNumber: application.consumer_number,
  utilityCode: application.utility_code,
  utilityName: application.utilities.name,
  sitePincode: application.site_pincode,
});

/** The newest successful reading of each document, as the checks need it. */
export function toCheckedDocuments(documents: readonly StoredDocument[]) {
  return documents.flatMap((document) => {
    const run = document.extraction_runs[0];
    if (!run || !isExtractable(document.document_type)) return [];
    const legibility = (run.raw_output as { legibility?: CaseDocument["legibility"] } | null)?.legibility;
    const checked: CaseDocument = {
      type: document.document_type,
      detectedType: run.detected_type && isExtractable(run.detected_type) ? run.detected_type : "other",
      legibility: legibility ?? "clear",
      values: Object.fromEntries(
        run.extracted_fields.map((field) => [field.field_key, effectiveValue(field)]),
      ) as FieldValues,
    };
    return [{ id: document.id, runId: run.id, checked }];
  });
}

/** Reads what the checks need, as the signed-in member. */
async function loadCase(applicationId: string) {
  const supabase = await createClient();
  const [application, documents] = await Promise.all([
    supabase
      .from("applications")
      .select("org_id, consumer_number, site_pincode, utility_code, customers(full_name), utilities(name)")
      .eq("id", applicationId)
      .maybeSingle(),
    supabase
      .from("documents")
      .select(
        "id, document_type, extraction_runs(id, status, detected_type, raw_output, started_at, extracted_fields(field_key, ai_value, final_value, review))",
      )
      .eq("application_id", applicationId)
      .in("status", ["pending_review", "verified"])
      .in("document_type", [...EXTRACTABLE_TYPES])
      .eq("extraction_runs.status", "succeeded")
      .order("started_at", { referencedTable: "extraction_runs", ascending: false })
      .limit(1, { referencedTable: "extraction_runs" }),
  ]);
  if (application.error) throw new Error("Could not load the application", { cause: application.error });
  if (documents.error) throw new Error("Could not load the documents", { cause: documents.error });
  return application.data && { application: application.data, documents: documents.data };
}

/**
 * Runs the checks again and stores the result. Call it after any value the checks use has
 * changed: a new extraction, a correction, a replaced document or an edited application.
 */
export async function refreshFindings(applicationId: string): Promise<void> {
  let data = await loadCase(applicationId);
  // If another request changed the case while this one was saving, check once more.
  for (let attempt = 0; data && attempt < 3; attempt += 1) {
    const { application } = data;
    const read = toCheckedDocuments(data.documents);

    const findings = checkCase(
      toRecord(application),
      read.map((document) => document.checked),
      todayInIndia(),
    ).flatMap((finding) => {
      const document = read.find((candidate) => candidate.checked.type === finding.documentType);
      // A missing document has no row to attach to. The checklist shows it instead.
      if (!document) return [];
      const related = read.find((candidate) => candidate.checked.type === finding.relatedType);
      return [
        {
          document_id: document.id,
          related_document_id: related?.id ?? null,
          run_id: document.runId,
          code: finding.code,
          severity: finding.severity,
          message: finding.message,
          details: {
            field: finding.field ?? null,
            compared: finding.compared,
            signature: JSON.stringify([finding.field ?? null, finding.compared]),
          },
        },
      ];
    });

    const { error } = await createAdminClient().rpc("sync_rule_findings", {
      p_org_id: application.org_id,
      p_application_id: applicationId,
      p_findings: findings,
    });
    if (error) throw new Error("Could not save the findings", { cause: error });

    const latest = await loadCase(applicationId);
    if (JSON.stringify(latest) === JSON.stringify(data)) return;
    data = latest;
  }
}

export type ExtractionResult =
  | { status: "done"; applicationId: string }
  | { status: "failed"; applicationId: string; code: ExtractionErrorCode }
  | { status: "not_found" | "already_running" | "just_read" }
  | { status: "refused"; refusal: AiRefusal };

/** Reads one document with AI and stores the run. The caller must be an office member. */
export async function runExtraction(documentId: string, memberId: string): Promise<ExtractionResult> {
  // Row-level security decides whether this member may see the document at all.
  const supabase = await createClient();
  const { data: document, error } = await supabase
    .from("documents")
    .select("id, org_id, application_id, storage_path, mime_type")
    .eq("id", documentId)
    .maybeSingle();
  if (error) throw new Error("Could not load the document", { cause: error });
  if (!document) return { status: "not_found" };

  const admin = createAdminClient();
  const model = configuredModel();
  const { data: runId, error: startError } = await admin.rpc("start_extraction", {
    p_org_id: document.org_id,
    p_document_id: document.id,
    p_requested_by: memberId,
    p_provider: model.provider,
    p_model: model.model,
    p_prompt_version: PROMPT_VERSION,
    p_contract_version: CONTRACT_VERSION,
  });
  if (startError) {
    if (startError.code === "23505") return { status: "already_running" };
    if (startError.code === "P0002") return { status: "not_found" };
    if (startError.hint === "just_read") return { status: "just_read" };
    if (startError.hint === "daily_limit" || startError.hint === "too_fast") {
      return { status: "refused", refusal: startError.hint };
    }
    throw new Error("Could not start reading the document", { cause: startError });
  }

  const applicationId = document.application_id;
  const fail = async (code: ExtractionErrorCode, usage?: object): Promise<ExtractionResult> => {
    const { error: saveError } = await admin
      .from("extraction_runs")
      .update({ status: "failed", error_code: code, finished_at: new Date().toISOString(), ...usage })
      .eq("id", runId)
      .eq("status", "running");
    if (saveError) console.error("Could not record a failed run", runId, saveError.message);
    return { status: "failed", applicationId, code };
  };

  try {
    if (!isDocumentPath(document.storage_path)) throw new Error("Unexpected storage path");
    const file = await admin.storage.from("documents").download(document.storage_path);
    if (file.error) throw new Error("Could not download the document", { cause: file.error });
    const outcome = await extractDocument(model, {
      bytes: new Uint8Array(await file.data.arrayBuffer()),
      mimeType: document.mime_type,
    });
    const usage = {
      input_tokens: outcome.usage.inputTokens,
      output_tokens: outcome.usage.outputTokens,
      cost_usd: outcome.usage.costUsd,
      duration_ms: outcome.usage.durationMs,
    };
    if (!outcome.ok) {
      const { code, cause } = outcome.error;
      if (code !== "not_configured") console.error("Extraction failed", runId, code, safeCause(cause));
      return await fail(code, usage);
    }
    const { error: saveError } = await admin.rpc("complete_extraction", {
      p_run_id: runId,
      p_result: {
        detected_type: outcome.detectedType,
        type_confidence: outcome.safeOutput.type_confidence,
        raw_output: outcome.safeOutput,
        fields: outcome.fields,
        ...usage,
      },
    });
    if (saveError) throw new Error("Could not save the result", { cause: saveError });
  } catch (cause) {
    console.error("Extraction failed", runId, safeCause(cause));
    return await fail(cause instanceof ExtractionError ? cause.code : "internal");
  }
  await refreshFindings(applicationId);
  return { status: "done", applicationId };
}
