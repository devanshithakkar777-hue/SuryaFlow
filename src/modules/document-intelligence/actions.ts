"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isDocumentPath } from "@/lib/document-path";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { recordAiOutcome } from "@/modules/ai-history/record";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { getMember } from "@/modules/identity/session";
import {
  CONTRACT_VERSION,
  documentReviewSchema,
  fieldReviewSchema,
  FIELDS_BY_TYPE,
  findingReviewSchema,
} from "./extraction-contract";
import { isExtractable, refreshFindings } from "./service";

const reopenDocumentSchema = z.object({
  documentId: z.uuid(),
  reason: z.string().trim().min(3, "Give a reason").max(500, "Use at most 500 characters"),
});

/** null means it worked. */
export type ReviewResult = { error: string } | null;

const NOT_ALLOWED = { error: "Sign in again as an office member to review documents." };
const STALE = { error: "This was changed by someone else. Reload the page and try again." };

async function officeMember() {
  const member = await getMember();
  return member && OFFICE_ROLES.includes(member.role) ? member : null;
}

function explain(error: { code: string; message: string; hint: string | null }): { error: string } {
  if (error.code === "P0002") return STALE;
  if (error.code === "42501") return NOT_ALLOWED;
  if (error.hint === "running") return { error: "The document is still being read. Wait a moment." };
  if (error.hint === "fields") return { error: "Review every value first." };
  if (error.hint === "blocker") {
    return { error: "A serious problem is not resolved. Dismiss it with a reason, or reject the document." };
  }
  console.error("Review failed", error.code, error.message);
  return { error: "The decision could not be saved. Try again." };
}

function refreshPages() {
  revalidatePath("/applications", "layout");
  revalidatePath("/documents");
  revalidatePath("/overview");
}

export async function reviewFields(input: unknown): Promise<ReviewResult> {
  if (!(await officeMember())) return NOT_ALLOWED;
  const parsed = z.array(fieldReviewSchema).min(1).max(20).safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  let applicationId: string | null = null;
  let failure: ReviewResult = null;
  for (const review of parsed.data) {
    const { data, error } = await supabase.rpc("review_field", {
      p_field_id: review.fieldId,
      p_decision: review.decision,
      p_final_value: review.decision === "corrected" ? review.finalValue : undefined,
    });
    if (error) {
      failure = explain(error);
      break;
    }
    applicationId = data;
  }
  // Decisions already saved must still be checked, even if a later one failed.
  if (applicationId) await refreshFindings(applicationId);
  refreshPages();
  return failure;
}

export async function reviewFinding(input: unknown): Promise<ReviewResult> {
  if (!(await officeMember())) return NOT_ALLOWED;
  const parsed = findingReviewSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_finding", {
    p_finding_id: parsed.data.findingId,
    p_decision: parsed.data.decision,
    p_note: parsed.data.note,
  });
  refreshPages();
  return error ? explain(error) : null;
}

export async function reviewDocument(input: unknown): Promise<ReviewResult> {
  if (!(await officeMember())) return NOT_ALLOWED;
  const parsed = documentReviewSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { documentId, decision } = parsed.data;
  const { data: document } = await supabase.from("documents").select("application_id").eq("id", documentId).maybeSingle();
  const { error } = await supabase.rpc("review_document", {
    p_document_id: documentId,
    p_decision: decision,
    p_reason: parsed.data.decision === "rejected" ? parsed.data.reason : undefined,
  });
  // A rejected document no longer counts when the others are compared.
  if (!error && decision === "rejected" && document) await refreshFindings(document.application_id);
  refreshPages();
  return error ? explain(error) : null;
}

/** Puts a verified document back in review. The database checks the role and keeps the first decision. */
export async function reopenDocument(input: unknown): Promise<ReviewResult> {
  if (!(await officeMember())) return NOT_ALLOWED;
  const parsed = reopenDocumentSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.rpc("reopen_document_review", {
    p_document_id: parsed.data.documentId,
    p_reason: parsed.data.reason,
  });
  refreshPages();
  if (error?.code === "P0001") return { error: error.message };
  return error ? explain(error) : null;
}

const removeFileSchema = z.object({
  documentId: z.uuid(),
  reason: z.string().trim().max(500, "Use at most 500 characters"),
});

/**
 * Deletes the stored file of one document and keeps its record. The database decides who may do it and
 * records the reason first, so a file never disappears without a trace. If the storage fails, the
 * same call finishes the removal later.
 */
export async function removeDocumentFile(input: unknown): Promise<ReviewResult> {
  const member = await officeMember();
  if (member?.role !== "owner") return { error: "Only an owner can remove a stored file." };
  const parsed = removeFileSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { documentId, reason } = parsed.data;
  const supabase = await createClient();
  const { data: document } = await supabase
    .from("documents")
    .select("application_id, storage_path")
    .eq("id", documentId)
    .maybeSingle();
  if (!document || !isDocumentPath(document.storage_path)) return STALE;
  const { error } = await supabase.rpc("remove_document_file", { p_document_id: documentId, p_reason: reason });
  if (error) return error.code === "P0001" ? { error: error.message } : explain(error);

  const admin = createAdminClient();
  const files = admin.storage.from("documents");
  const removed = await files.remove([document.storage_path]);
  const left = await files.exists(document.storage_path);
  const deleted = !removed.error && !left.data;
  const confirmed = deleted && !(await admin.rpc("confirm_file_deleted", { p_document_id: documentId })).error;
  if (!confirmed) console.error("File removal not finished", documentId);
  await refreshFindings(document.application_id);
  refreshPages();
  return confirmed ? null : { error: "The removal is recorded, but the file is not deleted yet. Try again in a minute." };
}

/** Notes whether the person used the type the AI suggested. */
export async function recordTypeChoice(runId: unknown, used: unknown): Promise<void> {
  const parsed = z.tuple([z.uuid(), z.boolean()]).safeParse([runId, used]);
  if (parsed.success && (await officeMember())) await recordAiOutcome(parsed.data[0], parsed.data[1] ? "used" : "discarded");
}

/** Opens an empty set of values for a person to fill in without AI. */
export async function startManualEntry(documentId: unknown): Promise<ReviewResult> {
  if (!(await officeMember())) return NOT_ALLOWED;
  const id = z.uuid().safeParse(documentId);
  if (!id.success) return STALE;
  const supabase = await createClient();
  const { data: document } = await supabase
    .from("documents")
    .select("application_id, document_type")
    .eq("id", id.data)
    .maybeSingle();
  if (!document || !isExtractable(document.document_type)) return STALE;
  const { error } = await supabase.rpc("start_manual_entry", {
    p_document_id: id.data,
    p_contract_version: CONTRACT_VERSION,
    p_field_keys: [...FIELDS_BY_TYPE[document.document_type]],
  });
  if (!error) await refreshFindings(document.application_id);
  refreshPages();
  return error ? explain(error) : null;
}
