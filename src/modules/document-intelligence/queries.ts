import "server-only";
import { isDocumentPath } from "@/lib/document-path";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { documentHistory } from "./history";

const LINK_SECONDS = 15 * 60;

/** Everything the review page shows for one application, or null when it is not visible. */
export async function getReviewCase(applicationId: string) {
  const supabase = await createClient();
  const [application, documents, findings, types] = await Promise.all([
    supabase
      .from("applications")
      .select("id, reference_no, status, consumer_number, site_pincode, utility_code, customers(full_name), utilities(name)")
      .eq("id", applicationId)
      .maybeSingle(),
    supabase
      .from("documents")
      .select(
        "id, document_type, original_name, mime_type, storage_path, status, uploaded_at, reviewed_at, reviewer:profiles!documents_org_id_reviewed_by_fkey(full_name), rejection_reason, reopen_reason, file_removal_reason, file_removal_at, file_deleted_at, remover:profiles!documents_file_removal_by_fkey(full_name), document_types(label), extraction_runs(id, status, provider, model, detected_type, started_at, duration_ms, error_code, raw_output, extracted_fields(id, field_key, ai_value, confidence, evidence, page, review, final_value))",
      )
      .eq("application_id", applicationId)
      .neq("status", "superseded")
      .order("uploaded_at", { ascending: true })
      .order("started_at", { referencedTable: "extraction_runs", ascending: false }),
    supabase
      .from("findings")
      .select("id, document_id, code, severity, message, details, status, resolution_note")
      .eq("application_id", applicationId)
      .order("created_at"),
    supabase.from("document_types").select("code, label").order("label"),
  ]);
  for (const { error } of [application, documents, findings, types]) {
    if (error) throw new Error("Could not load the documents", { cause: error });
  }
  if (!application.data) return null;
  return {
    application: application.data,
    documents: documents.data ?? [],
    findings: findings.data ?? [],
    types: types.data ?? [],
  };
}
export type ReviewCase = NonNullable<Awaited<ReturnType<typeof getReviewCase>>>;
export type ReviewedDocument = ReviewCase["documents"][number];

/** A short-lived link to one file. Call it only with a path read through the member's own access. */
export async function createFileLink(storagePath: string): Promise<string | null> {
  if (!isDocumentPath(storagePath)) {
    console.error("Refused a link to an unexpected storage path");
    return null;
  }
  const { data } = await createAdminClient().storage.from("documents").createSignedUrl(storagePath, LINK_SECONDS);
  return data?.signedUrl ?? null;
}

/** Who did what to one document, and the earlier copies it replaced. */
export async function getDocumentHistory(applicationId: string, documentId: string) {
  const supabase = await createClient();
  const { data: document, error } = await supabase
    .from("documents")
    .select("document_type, uploaded_at, uploaded_by, replace_reason")
    .eq("application_id", applicationId)
    .eq("id", documentId)
    .maybeSingle();
  if (error) throw new Error("Could not load the history", { cause: error });
  if (!document) return null;
  const [runs, changes, findings, earlier, people] = await Promise.all([
    supabase
      .from("extraction_runs")
      .select(
        "status, provider, model, started_at, error_code, requested_by, extracted_fields(field_key, ai_value, final_value, review, reviewed_by, reviewed_at)",
      )
      .eq("document_id", documentId),
    supabase
      .from("audit_log")
      .select("at, actor_id, before, after")
      .eq("application_id", applicationId)
      .eq("entity", "documents")
      .eq("entity_id", documentId)
      .eq("action", "update"),
    supabase
      .from("findings")
      .select("status, message, resolution_note, resolved_by, resolved_at")
      .eq("document_id", documentId),
    supabase
      .from("documents")
      .select("id, original_name, uploaded_at, storage_path, file_removal_at, file_deleted_at")
      .eq("application_id", applicationId)
      .eq("document_type", document.document_type)
      .eq("status", "superseded")
      .lt("uploaded_at", document.uploaded_at)
      .order("uploaded_at", { ascending: false })
      .limit(5),
    supabase.from("profiles").select("id, full_name"),
  ]);
  for (const result of [runs, changes, findings, earlier, people]) {
    if (result.error) throw new Error("Could not load the history", { cause: result.error });
  }
  const names = new Map((people.data ?? []).map((person) => [person.id, person.full_name]));
  return {
    events: documentHistory({
      ...document,
      runs: runs.data ?? [],
      changes: changes.data ?? [],
      findings: findings.data ?? [],
    }).map(({ actorId, ...event }) => ({ ...event, actor: actorId ? (names.get(actorId) ?? "A former member") : "SuryaFlow" })),
    earlier: await Promise.all(
      (earlier.data ?? []).map(async ({ storage_path, ...copy }) => ({
        ...copy,
        url: copy.file_removal_at ? null : await createFileLink(storage_path),
      })),
    ),
  };
}
export type DocumentHistory = NonNullable<Awaited<ReturnType<typeof getDocumentHistory>>>;
