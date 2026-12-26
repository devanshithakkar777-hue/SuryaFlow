/** Below the 10 MB at which Next.js cuts off request bodies, leaving room for the form around it. */
export const MAX_FILE_BYTES = 8 * 1024 * 1024;
export const ACCEPTED_FILES = "application/pdf,image/jpeg,image/png,image/webp";

const starts = (bytes: Uint8Array, text: string, offset = 0) =>
  [...text].every((character, index) => bytes[offset + index] === character.charCodeAt(0));

/** Decides the type from the content. The name and type a browser sends prove nothing. */
export function detectFileType(bytes: Uint8Array): { mimeType: string; extension: string } | null {
  if (starts(bytes, "%PDF-")) return { mimeType: "application/pdf", extension: "pdf" };
  if (starts(bytes, "\xff\xd8\xff")) return { mimeType: "image/jpeg", extension: "jpg" };
  if (starts(bytes, "\x89PNG\r\n\x1a\n")) return { mimeType: "image/png", extension: "png" };
  if (starts(bytes, "RIFF") && starts(bytes, "WEBP", 8)) return { mimeType: "image/webp", extension: "webp" };
  return null;
}
