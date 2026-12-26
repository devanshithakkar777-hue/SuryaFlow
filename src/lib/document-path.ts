const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const DOCUMENT_PATH = new RegExp(`^${UUID}/${UUID}/${UUID}\\.(?:pdf|jpg|png|webp)$`);

/**
 * True for "installer/application/file.ext" and nothing else. The database only checks that a path
 * starts with the member's own folder, so "own/case/../../other/case/file.pdf" would pass there and
 * resolve to another installer's file. Check every path before using it with the server key.
 */
export function isDocumentPath(path: string): boolean {
  return DOCUMENT_PATH.test(path);
}
