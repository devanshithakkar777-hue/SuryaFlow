import { z } from "zod";

export const DEFAULT_DAYS = 90;
export const LONGEST_DAYS = 366;

export type AnalyticsFilters = {
  from: string;
  to: string;
  personId: string;
  status: "" | "open" | "on_hold";
  utility: string;
};

/** Adds days to a YYYY-MM-DD date. */
export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

type Known = { today: string; people: readonly string[]; utilities: readonly string[] };

/**
 * Reads the filters from the address. A value that cannot be used is replaced by its default and
 * named in `problems`, so the page never shows figures for something other than what it says.
 */
export function parseFilters(raw: Record<"from" | "to" | "person" | "status" | "discom", string>, known: Known) {
  const problems: string[] = [];
  const { today } = known;
  const standard = { from: addDays(today, 1 - DEFAULT_DAYS), to: today };
  let period = standard;
  if (raw.from || raw.to) {
    const dates = z.object({ from: z.iso.date(), to: z.iso.date() }).safeParse({ from: raw.from, to: raw.to || today });
    if (!dates.success) problems.push("Choose a valid start and end date.");
    else if (dates.data.from > dates.data.to) problems.push("The start date must be on or before the end date.");
    else if (dates.data.to > today) problems.push("The end date cannot be in the future.");
    else if (daysBetween(dates.data.from, dates.data.to) > LONGEST_DAYS) problems.push("Choose a period of one year or less.");
    else period = dates.data;
    if (problems.length > 0) problems.push(`Showing the last ${DEFAULT_DAYS} days instead.`);
  }
  const personId = known.people.includes(raw.person) ? raw.person : "";
  if (raw.person && !personId) problems.push("That person is not in your team. Showing everyone.");
  const utility = known.utilities.includes(raw.discom) ? raw.discom : "";
  if (raw.discom && !utility) problems.push("That DISCOM is not known. Showing all of them.");
  const status = raw.status === "open" || raw.status === "on_hold" ? raw.status : "";
  if (raw.status && !status) problems.push("That status cannot be used here. Showing all active applications.");
  return { filters: { ...period, personId, status, utility } satisfies AnalyticsFilters, problems };
}
