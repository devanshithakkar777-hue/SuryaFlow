const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

/** Formats a date-only value (YYYY-MM-DD) or a timestamp in Indian time. */
export function formatDate(value: string): string {
  return dateFormat.format(new Date(value.length === 10 ? `${value}T00:00:00+05:30` : value));
}

const dateTimeFormat = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

export function formatDateTime(value: string): string {
  return dateTimeFormat.format(new Date(value));
}

/** Today's date in India as YYYY-MM-DD, whatever the server's time zone. */
export function todayInIndia(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

/** A date-only value some days later. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
}

/** The number staff use to refer to an application. */
export function formatReference(referenceNo: number): string {
  return `SF-${String(referenceNo).padStart(4, "0")}`;
}
