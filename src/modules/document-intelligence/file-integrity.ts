const END_MARKERS: Record<string, string> = {
  "application/pdf": "%%EOF",
  "image/jpeg": "\xff\xd9",
  "image/png": "IEND",
};

/**
 * Catches files that were cut off on the way, before anyone waits for a reading that cannot work.
 * It only looks for the end marker or length its format needs, so a whole file is never refused.
 * A file can still be damaged in other ways; the AI service then refuses it.
 */
export function isTruncated(bytes: Uint8Array, mimeType: string): boolean {
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length);
  if (mimeType === "image/webp") return buffer.length < 12 || buffer.readUInt32LE(4) + 8 > buffer.length;
  const marker = END_MARKERS[mimeType];
  return marker !== undefined && !buffer.includes(marker, 0, "latin1");
}
