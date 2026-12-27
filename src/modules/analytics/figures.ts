import { listHref } from "@/lib/search-params";
import type { AnalyticsFilters } from "./filters";

type FigureInfo = {
  title: string;
  /** What is counted, in one or two sentences. The full dictionary: docs/product/management-analytics.md. */
  counts: string;
  /** "now" ignores the period. "period" ignores the status. */
  basis: "now" | "period";
  /** What the date and the days of each row mean. Left out when the figure has none. */
  date?: string;
  days?: string;
};

const AT_STAGE = "Time at stage";
const now = (title: string, counts: string, more: Pick<FigureInfo, "date" | "days"> = {}): FigureInfo => ({
  title, counts, basis: "now", ...more,
});
const period = (title: string, counts: string, more: Pick<FigureInfo, "date" | "days"> = {}): FigureInfo => ({
  title, counts, basis: "period", ...more,
});

/** Every figure that opens its records. The names are the ones analytics_records() accepts. */
export const FIGURES = {
  active: now("Active applications", "Applications that are open or on hold.", { days: AT_STAGE }),
  open: now("Open applications", "Applications with the status Open.", { days: AT_STAGE }),
  on_hold: now("Applications on hold", "Applications with the status On hold.", { days: AT_STAGE }),
  needs_attention: now(
    "Applications that need attention",
    "Active applications with at least one reason from the monitoring rules. An application with several reasons counts once.",
    { days: AT_STAGE },
  ),
  blocked: now(
    "Blocked applications",
    "Active applications that monitoring marks as Blocked: they cannot move until something is fixed. They are part of the applications that need attention.",
    { days: AT_STAGE },
  ),
  no_recent_progress: now(
    "No recent progress",
    "Open applications whose last recorded progress is older than your company’s limit. Uploads and phone calls do not count as progress.",
    { days: AT_STAGE },
  ),
  awaiting_documents: now(
    "Waiting for documents",
    "Open applications where a document for the next stage is missing, or was rejected and has no newer file.",
    { days: AT_STAGE },
  ),
  awaiting_official_update: now(
    "Ready for an official update",
    "Open applications whose next stage is official and whose required documents are all verified. Staff check outside SuryaFlow and record the result.",
    { days: AT_STAGE },
  ),
  cases_without_message: now(
    "Open applications with no message in this period",
    "Open applications where no customer message is recorded as sent between the two dates. A phone call that nobody recorded is not known to SuryaFlow.",
    { days: AT_STAGE },
  ),
  document_problems: now(
    "Applications with a document problem",
    "Active applications with a file to replace or an unsettled problem on a current file. Each application counts once.",
    { days: AT_STAGE },
  ),
  documents_waiting: now("Documents waiting for review", "Current files of active applications that nobody has verified or rejected.", {
    date: "Added", days: "Waiting",
  }),
  documents_verified: now(
    "Verified documents",
    "Current files of active applications that our staff verified and that still match the application. This is not an official approval.",
    { date: "Added" },
  ),
  documents_mismatched: now(
    "Verified documents that no longer match",
    "Verified files with a serious difference from the application that was found or caused later.",
    { date: "Added" },
  ),
  documents_rejected: now("Rejected documents", "Current files of active applications that our staff rejected.", { date: "Added" }),
  documents_to_replace: now(
    "Documents that need a new file",
    "Rejected files with no newer file waiting or verified. Several rejected copies of one document count once.",
    { date: "Added" },
  ),
  tasks_unfinished: now("Unfinished tasks", "Tasks of active applications that are to do, in progress or blocked.", { date: "Due" }),
  tasks_blocked: now("Blocked tasks", "Unfinished tasks that someone marked as blocked.", { date: "Due" }),
  tasks_overdue: now("Overdue tasks", "Unfinished tasks whose due date has passed. Due today is not overdue.", { date: "Due" }),
  tasks_undated: now("Tasks without a due date", "Unfinished tasks with no due date. They can never become overdue."),
  tasks_due_soon: now("Tasks due in the next 7 days", "Unfinished tasks due today or in the next seven days.", { date: "Due" }),
  field_unfinished: now("Field tasks", "Unfinished tasks marked as work for a technician.", { date: "Due" }),
  field_overdue: now("Overdue field tasks", "Unfinished field tasks whose due date has passed.", { date: "Due" }),
  field_blocked: now("Blocked field tasks", "Unfinished field tasks that the technician marked as blocked.", { date: "Due" }),
  visits_today: now("Visits planned for today", "Unfinished field tasks with today as the visit date.", { date: "Visit" }),
  visits_next_week: now("Visits in the next 7 days", "Unfinished field tasks with a visit date from tomorrow to seven days from now.", {
    date: "Visit",
  }),
  visits_later: now("Later visits", "Unfinished field tasks with a visit date more than seven days from now.", { date: "Visit" }),
  visits_passed: now(
    "Visits with a date that has passed",
    "Unfinished field tasks whose visit date is before today. The visit was missed, or nobody recorded the result.",
    { date: "Visit" },
  ),
  visits_unplanned: now("Field tasks without a visit date", "Unfinished field tasks that have no visit date yet.", { date: "Due" }),
  work_to_check: now("Field work to check", "Finished field tasks that wait for the office to check them.", { date: "Finished" }),
  photos_missing: now("Site photos not uploaded", "Site photos the next stage needs, with no file. Open applications only."),
  photos_rejected: now("Site photos rejected", "Site photos the next stage needs, rejected and not replaced. Open applications only."),
  photos_waiting: now("Site photos waiting for review", "Site photos the next stage needs that wait for review. Open applications only."),
  completed: period(
    "Applications completed",
    "Applications that are completed now and whose latest change to Completed falls between the two dates.",
    { date: "Completed" },
  ),
  completed_without_date: period(
    "Completed with no recorded date",
    "Completed applications that were added as already completed, so SuryaFlow does not know when it happened. The dates do not apply.",
  ),
  added: period("Applications added", "Applications saved in SuryaFlow between the two dates.", { date: "Added", days: AT_STAGE }),
  period_verified: period("Documents verified", "Documents whose last decision between the two dates was Verified.", { date: "Decided" }),
  period_rejected: period("Documents rejected", "Documents whose last decision between the two dates was Rejected.", { date: "Decided" }),
  tasks_finished: period("Tasks finished", "Tasks marked as done between the two dates.", { date: "Finished" }),
  field_finished: period("Field tasks finished", "Field tasks marked as done between the two dates.", { date: "Finished" }),
  stage_time: period(
    "Time spent at this stage",
    "Applications that left this stage between the two dates. Applications caught up from old records and stages that were moved back are left out.",
    { date: "Left the stage", days: "Time spent" },
  ),
  review_time: period("Time to the first review", "Documents whose first decision falls between the two dates.", {
    date: "First decision", days: "Time taken",
  }),
  task_time: period("Time to finish a task", "Tasks finished between the two dates, from the moment they were added.", {
    date: "Finished", days: "Time taken",
  }),
  task_time_invalid: period("Tasks left out of the time", "Finished tasks whose finish time is before the time they were added.", {
    date: "Finished",
  }),
  messages_reviewed: period("Messages reviewed", "Customer messages that a person checked and saved between the two dates.", {
    date: "Reviewed or sent",
  }),
  messages_sent: period(
    "Messages recorded as sent",
    "Customer messages with a sending date between the two dates, as staff recorded it. SuryaFlow does not send messages and has no proof of delivery.",
    { date: "Sent" },
  ),
  messages_not_sent: period(
    "Reviewed, not recorded as sent",
    "Messages reviewed between the two dates that nobody recorded as sent, up to now.",
    { date: "Reviewed" },
  ),
  customers_messaged: period(
    "Customers with a message",
    "Customers with at least one message recorded as sent between the two dates. Each customer counts once and shows their latest message.",
    { date: "Latest sent" },
  ),
} satisfies Record<string, FigureInfo>;

export type FigureName = keyof typeof FIGURES;
export const isFigure = (value: string): value is FigureName => Object.hasOwn(FIGURES, value);
export const figureInfo = (name: FigureName): FigureInfo => FIGURES[name];

/** The filters as they stand in the address of both analytics pages. */
export function filterParams(filters: AnalyticsFilters) {
  return {
    from: filters.from, to: filters.to, person: filters.personId, status: filters.status, discom: filters.utility,
  };
}

type Narrow = { stage?: string; nobody?: boolean; page?: number };

/** The list of records behind a figure, under the filters the figure was counted with. */
export function recordsHref(figure: FigureName, filters: AnalyticsFilters, { stage, nobody, page }: Narrow = {}) {
  return listHref("/analytics/records", {
    figure, ...filterParams(filters), stage: stage ?? "", nobody: nobody ? "1" : "", page: page && page > 1 ? page : "",
  });
}
