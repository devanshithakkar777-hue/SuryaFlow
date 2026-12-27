import { z } from "zod";

/** Fewer records than this say too little about how long work usually takes. Our own choice. */
export const MIN_RECORDS = 5;
/** Whole weeks needed before the weekly chart means anything. */
export const MIN_WEEKS = 4;

const count = z.number().int().nonnegative();
const timeSchema = z.object({
  count,
  average: z.number().nullable(),
  median: z.number().nullable(),
  longest: z.number().nullable(),
});
export type TimeStats = z.infer<typeof timeSchema>;

const stage = { stage_code: z.string(), label: z.string(), position: z.number() };

export const reportSchema = z.object({
  applications: z.object({
    total: count,
    open: count,
    on_hold: count,
    completed: count,
    withdrawn: count,
    closed_by_authority: count,
  }),
  current: z.object({
    active: count,
    needs_attention: count,
    blocked: count,
    no_recent_progress: count,
    awaiting_documents: count,
    awaiting_official_update: count,
  }),
  stages: z.array(
    z.object({
      ...stage,
      next_label: z.string().nullable(),
      next_actor: z.enum(["installer", "customer", "discom", "government"]).nullable(),
      open_count: count,
      on_hold_count: count,
      attention_count: count,
      waiting: timeSchema,
    }),
  ),
  workload: z.array(
    z.object({
      id: z.string().nullable(),
      full_name: z.string().nullable(),
      is_active: z.boolean(),
      unfinished: count,
      blocked: count,
      overdue: count,
      due_soon: count,
      applications: count,
    }),
  ),
  documents: z.object({
    waiting: count,
    verified: count,
    mismatched: count,
    rejected: count,
    need_replacement: count,
    applications_with_problems: count,
    oldest_waiting_days: z.number().nullable(),
  }),
  tasks: z.object({ unfinished: count, to_do: count, in_progress: count, blocked: count, overdue: count, undated: count }),
  field: z.object({ unfinished: count, to_do: count, in_progress: count, blocked: count, overdue: count, due_soon: count }),
  visits: z.object({ today: count, next_week: count, later: count, passed: count, unplanned: count, to_check: count }),
  site_evidence: z.object({ missing: count, rejected: count, waiting: count }),
  period: z.object({
    completed: count,
    completed_without_date: count,
    documents_verified: count,
    documents_rejected: count,
    review_wait: timeSchema,
    tasks_finished: count,
    field_tasks_finished: count,
    task_time: timeSchema,
    tasks_without_valid_time: count,
    stages: z.array(z.object({ ...stage, time: timeSchema })),
  }),
  messages: z.object({ reviewed: count, sent: count, not_sent: count, customers: count, cases_without: count }),
  weeks: z.array(z.object({ starts_on: z.iso.date(), added: count, completed: count })),
});
export type Report = z.infer<typeof reportSchema>;

/** One record behind a figure. */
export const recordsSchema = z.array(
  z.object({
    kind: z.enum(["application", "document", "task", "evidence", "message", "customer"]),
    record_id: z.string(),
    application_id: z.string().nullable(),
    reference_no: z.number().nullable(),
    customer_name: z.string(),
    title: z.string(),
    person: z.string().nullable(),
    happened_on: z.iso.date().nullable(),
    days: z.number().nullable(),
    total: count,
  }),
);
export type FigureRecord = z.infer<typeof recordsSchema>[number];

export type Duration =
  | { kind: "measured"; count: number; average: number; median: number; longest: number }
  | { kind: "insufficient"; count: number };

/** Hides a duration that rests on too few records. The count is always kept. */
export function toDuration({ count: records, average, median, longest }: TimeStats): Duration {
  if (records < MIN_RECORDS || average === null || median === null || longest === null) {
    return { kind: "insufficient", count: records };
  }
  return { kind: "measured", count: records, average, median, longest };
}

/** Days with one decimal, or hours when it is under a day. */
export function formatDays(days: number): string {
  if (days > 0 && days < 1) {
    const hours = Math.round(days * 24);
    if (hours === 0) return "Under an hour";
    if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"}`;
  }
  const rounded = Math.round(days * 10) / 10;
  return `${rounded} ${rounded === 1 ? "day" : "days"}`;
}

export type Focus = { title: string; detail: string; target: "stage" | "overdue" | "documents" | "slow"; value: string };

/**
 * Where to look first, from fixed rules: the fullest stage, the slowest step with enough records,
 * the person with the most overdue tasks, and files waiting for review. Ties take the earlier
 * stage or the name first in the list. It states what the records show and gives no cause.
 */
export function findFocus(report: Report): Focus[] {
  const focus: Focus[] = [];
  const most = <T>(items: T[], value: (item: T) => number) =>
    items.reduce<T | null>((best, item) => (best === null || value(item) > value(best) ? item : best), null);

  const fullest = most(report.stages, (item) => item.open_count);
  if (fullest && fullest.open_count > 0) {
    const longest = fullest.waiting.longest;
    focus.push({
      target: "stage",
      value: fullest.stage_code,
      title: `Most open applications are at “${fullest.label}”: ${fullest.open_count} of ${report.stages.reduce((sum, item) => sum + item.open_count, 0)}`,
      detail: [
        fullest.next_label && `Next step: ${fullest.next_label}.`,
        longest !== null && `The longest has been there ${formatDays(longest)}.`,
      ]
        .filter(Boolean)
        .join(" "),
    });
  }
  const slowest = most(
    report.period.stages.flatMap((item) => {
      const time = toDuration(item.time);
      return time.kind === "measured" && time.average > 0 ? [{ ...item, time }] : [];
    }),
    (item) => item.time.average,
  );
  if (slowest) {
    focus.push({
      target: "slow",
      value: slowest.stage_code,
      title: `Slowest measured stage in the chosen period: “${slowest.label}”`,
      detail: `Average ${formatDays(slowest.time.average)} over ${slowest.time.count} records. Applications still waiting there are not included.`,
    });
  }
  const overdue = most(report.workload, (item) => item.overdue);
  if (overdue && overdue.overdue > 0) {
    focus.push({
      target: "overdue",
      value: overdue.id ?? "",
      title: `Most overdue tasks: ${overdue.full_name ?? "Nobody assigned"}, ${overdue.overdue} of ${report.tasks.overdue}`,
      detail: `${overdue.unfinished} unfinished in all, ${overdue.blocked} blocked. Check whether work should move to someone else.`,
    });
  }
  const { waiting, oldest_waiting_days: oldest } = report.documents;
  if (waiting > 0 && oldest !== null) {
    focus.push({
      target: "documents",
      value: "",
      title: `${waiting} ${waiting === 1 ? "document waits" : "documents wait"} for review`,
      detail: `The oldest was uploaded ${formatDays(oldest)} ago.`,
    });
  }
  return focus;
}
