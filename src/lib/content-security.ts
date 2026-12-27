/**
 * What a page may load and run. Next.js reads the nonce from this header and puts it on its own
 * scripts, so a script that slipped into a page as text does not run.
 * `strict-dynamic` lets those scripts load the rest of the app.
 */
export function contentSecurityPolicy({ nonce, supabaseUrl, dev }: { nonce: string; supabaseUrl: string; dev: boolean }) {
  // Signed links to private files. The timed evaluation shows its files from memory (blob).
  const files = `blob: ${new URL(supabaseUrl).origin}`;
  return [
    "default-src 'self'",
    // React needs eval in development only, for its error messages.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // Menus and bars set their size in style attributes, which cannot carry a nonce.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: ${files}`,
    `frame-src 'self' ${files}`,
    // The browser's PDF viewer counts as an object for a file shown from memory.
    `object-src 'self' ${files}`,
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
