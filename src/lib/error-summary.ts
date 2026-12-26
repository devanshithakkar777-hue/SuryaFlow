/**
 * One line about a failure, for the server log. Provider errors carry the whole request and
 * response, and database errors can quote the row, so only these parts are safe to write down.
 */
export function errorSummary(error: unknown): string {
  if (!(error instanceof Error) && (typeof error !== "object" || error === null)) return String(error).slice(0, 200);
  const { name, message, code, status, body, cause } = error as Record<string, unknown>;
  // Google names the reason only in the body. The rest of the body is left out.
  const reason = /"reason":\s*"([A-Z_]{1,60})"/.exec(String(body ?? ""))?.[1];
  const parts = [name, code, status, reason, typeof message === "string" && message.slice(0, 200)].filter(Boolean);
  return parts.join(" ") + (cause ? `; caused by ${errorSummary(cause)}` : "");
}
