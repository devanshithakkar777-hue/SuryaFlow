import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { detectFileType, MAX_FILE_BYTES } from "@/modules/document-intelligence/file-check";
import { isTruncated } from "@/modules/document-intelligence/file-integrity";
import { getMember } from "@/modules/identity/session";
import { isExtractable, refreshFindings } from "@/modules/document-intelligence/service";
import { OFFICE_ROLES } from "@/modules/identity/roles";

const fieldsSchema = z.object({
  applicationId: z.uuid(),
  documentType: z.string().min(1).max(40),
  taskId: z.uuid().nullable(),
  replaceReason: z.string().max(500).nullable(),
});

/** Room for the form around the largest file. Next.js cuts bodies off at 10 MB. */
const MAX_BODY_BYTES = MAX_FILE_BYTES + 1024 * 1024;

const refuse = (status: number, error: string) => Response.json({ error }, { status });

/** Stores one document: multipart form with file, documentType and, for field work, taskId. */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/applications/[applicationId]/documents">,
) {
  const member = await getMember();
  if (!member) return refuse(401, "Sign in again to upload.");

  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return refuse(413, "This file is larger than 8 MB.");
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const input = fieldsSchema.safeParse({
    applicationId: (await params).applicationId,
    documentType: form?.get("documentType"),
    taskId: form?.get("taskId") || null,
    replaceReason: form?.get("replaceReason") || null,
  });
  if (!(file instanceof File) || !input.success) return refuse(400, "Choose a file and its type.");
  if (file.size === 0) return refuse(400, "This file is empty.");
  if (file.size > MAX_FILE_BYTES) return refuse(413, "This file is larger than 8 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectFileType(bytes);
  if (!type) return refuse(415, "Use a PDF, JPEG, PNG or WebP file. On an iPhone, share the photo as JPEG.");
  if (isTruncated(bytes, type.mimeType)) {
    return refuse(422, "This file is incomplete. Open it to check, then upload it again.");
  }

  const { applicationId, documentType, taskId, replaceReason } = input.data;
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("org_id").eq("id", member.id).single();
  if (!profile) return refuse(403, "You cannot upload to this application.");

  // The file is stored first, so a document row never points at nothing. The database function
  // makes the access decision; if it refuses, the file is removed again.
  const id = randomUUID();
  const path = `${profile.org_id}/${applicationId}/${id}.${type.extension}`;
  const storage = createAdminClient().storage.from("documents");
  const stored = await storage.upload(path, bytes, { contentType: type.mimeType });
  if (stored.error) {
    console.error("Upload failed", stored.error.message);
    return refuse(502, "The file could not be stored. Try again.");
  }
  const { error } = await supabase.rpc("register_document", {
    p_id: id,
    p_application_id: applicationId,
    p_document_type: documentType,
    p_storage_path: path,
    p_original_name: file.name.slice(0, 200),
    p_mime_type: type.mimeType,
    p_size_bytes: bytes.length,
    p_sha256: createHash("sha256").update(bytes).digest("hex"),
    p_task_id: taskId ?? undefined,
    p_replace_reason: replaceReason ?? undefined,
  });
  if (error) {
    const removed = await storage.remove([path]);
    if (removed.error) console.error("Orphan file", path, removed.error.message);
    if (error.code === "23505") return refuse(409, "This exact file is already on this application.");
    if (["42501", "P0002"].includes(error.code)) return refuse(403, "You cannot upload this here.");
    if (error.code === "22023") return refuse(400, "That kind of document cannot be uploaded.");
    // Rules written for staff, such as a closed application.
    if (error.code === "P0001") return refuse(409, error.message);
    console.error("Register document failed", error.code, error.message);
    return refuse(500, "The document could not be saved. Try again.");
  }

  // Replacing a document changes what the others are compared with.
  if (isExtractable(documentType) && OFFICE_ROLES.includes(member.role)) await refreshFindings(applicationId);
  revalidatePath("/", "layout");
  return Response.json({ documentId: id, readable: isExtractable(documentType) }, { status: 201 });
}
