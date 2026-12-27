/**
 * The error's name and status only. Its message can quote a document or the service's answer, so
 * it never reaches the logs. The run id beside it leads to the stored record.
 */
export function safeCause(cause: unknown): string {
  if (!(cause instanceof Error)) return "unknown";
  const { status, code } = cause as { status?: unknown; code?: unknown };
  const label = [status, code].find((value) => typeof value === "number" || (typeof value === "string" && /^[\w-]{1,40}$/.test(value)));
  return label === undefined ? cause.name : `${cause.name} ${label}`;
}
