import "server-only";
import { isDocumentPath } from "@/lib/document-path";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isExtractable } from "./service";

const LINK_SECONDS = 15 * 60;

/** Everything the review page shows for one application, or null when it is not visible. */
export async function getReviewCase(applicationId: string) {
  const supabase = await createClient();
  const [application, documents, findings, types] = await Promise.all([
    supabase
      .from("applications")
      .select("id, reference_no, status, consumer_number, site_pincode, customers(full_name), utilities(name)")
      .eq("id", applicationId)
      .maybeSingle(),
    supabase
      .from("documents")
      .select(
        "id, document_type, original_name, mime_type, storage_path, status, uploaded_at, reviewed_at, rejection_reason, reopen_reason, document_types(label), extraction_runs(id, status, provider, model, detected_type, started_at, duration_ms, error_code, raw_output, extracted_fields(id, field_key, ai_value, confidence, evidence, page, review, final_value))",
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

/** Documents waiting for a person, oldest first. */
export async function listDocumentsToReview() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("documents")
    .select(
      "id, document_type, uploaded_at, application_id, document_types(label), applications!documents_org_id_application_id_fkey(reference_no, customers(full_name)), extraction_runs(status, started_at), findings!findings_document_fkey(severity, status)",
    )
    .eq("status", "pending_review")
    .order("uploaded_at")
    .order("started_at", { referencedTable: "extraction_runs", ascending: false })
    .limit(200);
  if (error) throw new Error("Could not load the review queue", { cause: error });
  return data.map((document) => {
    const run = document.extraction_runs[0]?.status;
    const problems = document.findings.filter((finding) => finding.status !== "dismissed");
    return {
      id: document.id,
      applicationId: document.application_id,
      reference: document.applications.reference_no,
      customer: document.applications.customers.full_name,
      label: document.document_types.label,
      uploadedAt: document.uploaded_at,
      reading: isExtractable(document.document_type) ? (run ?? ("not_started" as const)) : ("not_needed" as const),
      problems: problems.length,
      blockers: problems.filter((finding) => finding.severity === "blocker").length,
    };
  });
}

