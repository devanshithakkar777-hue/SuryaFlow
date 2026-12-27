import { detectFileType, MAX_FILE_BYTES } from "./file-check";
import { isTruncated } from "./file-integrity";

/** Room for the form around the largest file. Next.js cuts bodies off at 10 MB. */
export const MAX_BODY_BYTES = MAX_FILE_BYTES + 1024 * 1024;

type Checked =
  | { ok: true; name: string; bytes: Uint8Array; mimeType: string; extension: string }
  | { ok: false; status: number; error: string };
const refuse = (status: number, error: string): Checked => ({ ok: false, status, error });

/** Decides from the content whether an uploaded file can be used. */
export async function checkUploadedFile(file: File): Promise<Checked> {
  if (file.size === 0) return refuse(400, "This file is empty.");
  if (file.size > MAX_FILE_BYTES) return refuse(413, "This file is larger than 8 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectFileType(bytes);
  if (!type) return refuse(415, "Use a PDF, JPEG, PNG or WebP file. On an iPhone, share the photo as JPEG.");
  if (isTruncated(bytes, type.mimeType)) {
    return refuse(422, "This file is incomplete. Open it to check, then upload it again.");
  }
  return { ok: true, name: file.name, bytes, ...type };
}
