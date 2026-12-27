import { ArrowRight, ChartNoAxesColumn, FolderOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Disclosure } from "@/components/disclosure";
import { LinkTabs } from "@/components/link-tabs";
import { Metric, MetricStrip } from "@/components/metric-strip";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { formatDate, formatDateTime, todayInIndia } from "@/lib/format";
import { listHref, param, type SearchParams } from "@/lib/search-params";
import { CountLink } from "@/modules/analytics/components/count-link";
import { DurationTable } from "@/modules/analytics/components/duration-table";
import { FigureList } from "@/modules/analytics/components/figure-list";
import { FilterForm } from "@/modules/analytics/components/filter-form";
import { StageTable } from "@/modules/analytics/components/stage-table";
import { WeeklyChart } from "@/modules/analytics/components/weekly-chart";
import { WorkloadTable } from "@/modules/analytics/components/workload-table";
import { filterParams, recordsHref, type FigureName } from "@/modules/analytics/figures";
import type { AnalyticsFilters } from "@/modules/analytics/filters";
import { getAnalyticsReport, readFilters } from "@/modules/analytics/queries";
import { findFocus, formatDays, MIN_RECORDS, type Focus, type Report } from "@/modules/analytics/report";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Analytics" };

type ViewProps = { report: Report; filters: AnalyticsFilters };

function TableNote({ children }: { children: React.ReactNode }) {
  return <p className="border-t bg-muted/50 px-5 py-3 text-xs text-muted-foreground">{children}</p>;
}

export default async function AnalyticsPage({ searchParams }: { searchParams: SearchParams }) {
  const member = await requireMember(["owner"]);
  const params = await searchParams;
  const view = param(params, "view") === "period" ? "period" : "now";
  const { filters: chosen, problems, people, utilities } = await readFilters(params);
  // The status describes an application today, so it says nothing about a past period.
  const filters = view === "period" ? { ...chosen, status: "" as const } : chosen;
  const report = await getAnalyticsReport(filters);
  const filtered = ["from", "to", "person", "status", "discom"].some((name) => param(params, name));
  const header = (
    <PageHeader
      title="Analytics"
      description={`${member.isDemo ? "Synthetic demonstration records, not a real company’s results. Counted" : "Counted from your records"} at ${formatDateTime(new Date().toISOString())}`}
    />
  );
  if (report.applications.total === 0 && !filtered) {
    return (
      <>
        {header}
        <div className="surface">
          <EmptyState
            icon={FolderOpen}
            title="Nothing to analyse yet"
            action={
              <Button asChild>
                <Link href="/applications/new">New application</Link>
              </Button>
            }
          >
            Figures appear once applications, documents and tasks are recorded.
          </EmptyState>
        </div>
      </>
    );
  }
  const viewHref = (name: "" | "period") => listHref("/analytics", { view: name, ...(filtered ? filterParams(chosen) : {}) });

  return (
    <>
      {header}
      <div className="space-y-6">
        <div className="flex">
          <LinkTabs
            label="Figures to show"
            tabs={[
              { label: "Now", href: viewHref(""), active: view === "now" },
              { label: "Over a period", href: viewHref("period"), active: view === "period" },
            ]}
          />
        </div>
        <FilterForm
          view={view}
          filters={chosen}
          today={todayInIndia()}
          people={people}
          utilities={utilities}
          problems={problems}
          filtered={filtered}
        />
        {view === "now" ? <NowView report={report} filters={filters} /> : <PeriodView report={report} filters={filters} />}
        <div className="surface overflow-clip">
          <Disclosure label="How the figures are counted">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Open any figure to see its exact definition and the records it counts.</li>
              <li>“Now” shows the records as they are at this moment. “Over a period” counts events between the two dates, both included.</li>
              <li>
                The person filter means the person responsible for applications and documents, the person assigned for tasks and
                visits, and the person who reviewed a message.
              </li>
              <li>Time at a stage uses the dates staff entered. Everything else uses the time SuryaFlow saved the record.</li>
              <li>Official stages are what your staff recorded. SuryaFlow does not read any government portal.</li>
            </ul>
          </Disclosure>
        </div>
      </div>
    </>
  );
}

function NowView({ report, filters }: ViewProps) {
  const { current, documents, tasks, field, visits, site_evidence: photos } = report;
  const href = (figure: FigureName) => recordsHref(figure, filters);
  const some = (figure: FigureName, value: number) => (value > 0 ? href(figure) : undefined);
  const focus = findFocus(report);
  const focusHref = (item: Focus) => {
    if (item.target === "slow") return `${listHref("/analytics", { view: "period", ...filterParams(filters) })}#time-by-stage`;
    if (item.target === "stage") return recordsHref("open", filters, { stage: item.value });
    if (item.target === "overdue") {
      return recordsHref("tasks_overdue", { ...filters, personId: item.value }, { nobody: !item.value });
    }
    return href("documents_waiting");
  };
  const onHold = filters.status === "on_hold";
  return (
    <>
      <section aria-label="Active applications now">
        <MetricStrip>
          <Metric
            label="Active applications"
            value={current.active}
            note={onHold ? "On hold" : `${report.applications.on_hold} on hold in all`}
            href={some("active", current.active)}
          />
          <Metric
            label="Blocked"
            value={current.blocked}
            note="Cannot move until something is fixed"
            tone={current.blocked > 0 ? "danger" : "neutral"}
            href={some("blocked", current.blocked)}
          />
          <Metric
            label="Need attention"
            value={current.needs_attention}
            note={onHold ? "Only official limits are watched on hold" : "Blocked applications included"}
            tone={current.needs_attention > 0 ? "warning" : "neutral"}
            href={some("needs_attention", current.needs_attention)}
          />
          <Metric
            label="Ready for an official update"
            value={onHold ? "–" : current.awaiting_official_update}
            note={onHold ? "Not checked on hold" : "Staff check outside SuryaFlow and record it"}
            href={some("awaiting_official_update", current.awaiting_official_update)}
          />
        </MetricStrip>
      </section>

      {focus.length > 0 && (
        <Section id="focus" title="Where to look first" note="From fixed rules, not a prediction">
          <ul className="divide-y">
            {focus.map((item) => (
              <li key={item.target} className="flex items-center justify-between gap-4 px-5 py-3">
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="text-muted-foreground">{item.detail}</p>
                </div>
                <Link
                  href={focusHref(item)}
                  prefetch={false}
                  className="link inline-flex min-h-11 shrink-0 items-center gap-1 md:min-h-0"
                >
                  Open<span className="sr-only">: {item.title}</span>
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section id="stages" title="Where applications wait" note="Days since the stage was reached, open applications only">
        <StageTable stages={report.stages} filters={filters} />
      </Section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Section id="visits" title="Site visits and field work" note="By planned visit date">
          <FigureList
            items={[
              {
                label: "Visit date has passed",
                value: visits.passed,
                note: "Missed, or the result was not recorded",
                href: href("visits_passed"),
                tone: "danger",
              },
              { label: "Visits today", value: visits.today, href: href("visits_today") },
              { label: "Visits in the next 7 days", value: visits.next_week, note: "From tomorrow", href: href("visits_next_week") },
              { label: "Later visits", value: visits.later, href: href("visits_later") },
              {
                label: "No visit date yet",
                value: visits.unplanned,
                note: "Field tasks that still need a date",
                href: href("visits_unplanned"),
                tone: "warning",
              },
              { label: "Blocked field tasks", value: field.blocked, note: "Part of the lines above", href: href("field_blocked"), tone: "danger" },
              { label: "Finished, waiting for an office check", value: visits.to_check, href: href("work_to_check") },
              ...(onHold
                ? []
                : [
                    { label: "Site photos not uploaded", value: photos.missing, note: "Needed for the next stage", href: href("photos_missing") },
                    { label: "Site photos rejected", value: photos.rejected, href: href("photos_rejected") },
                    { label: "Site photos waiting for review", value: photos.waiting, href: href("photos_waiting") },
                  ]),
            ]}
          />
        </Section>
        <Section id="documents" title="Documents" note="Latest files of active applications">
          <FigureList
            items={[
              ...(onHold
                ? []
                : [
                    {
                      label: "Applications waiting for documents",
                      value: current.awaiting_documents,
                      note: "Missing or rejected for the next stage",
                      href: href("awaiting_documents"),
                      tone: "warning" as const,
                    },
                  ]),
              {
                label: "Waiting for review",
                value: documents.waiting,
                note:
                  documents.oldest_waiting_days === null ? undefined : `Oldest: ${formatDays(documents.oldest_waiting_days)}`,
                href: href("documents_waiting"),
              },
              {
                label: "Need a new file",
                value: documents.need_replacement,
                note: "Rejected, with no newer file",
                href: href("documents_to_replace"),
              },
              {
                label: "Verified, but no longer matching",
                value: documents.mismatched,
                note: "A detail changed or a serious difference was found later",
                href: href("documents_mismatched"),
                tone: "danger",
              },
              {
                label: "Applications with a document problem",
                value: documents.applications_with_problems,
                note: "Each application counts once",
                href: href("document_problems"),
              },
              {
                label: "Verified by our staff",
                value: documents.verified,
                note: "Not an official approval",
                href: href("documents_verified"),
              },
              { label: "Rejected", value: documents.rejected, href: href("documents_rejected") },
            ]}
          />
        </Section>
      </div>

      <Section
        id="workload"
        title="Who holds the work"
        note={
          <>
            <CountLink value={tasks.unfinished} href={href("tasks_unfinished")} label="unfinished tasks" /> unfinished,{" "}
            <CountLink value={tasks.blocked} href={href("tasks_blocked")} label="blocked tasks" /> blocked,{" "}
            <CountLink value={tasks.overdue} href={href("tasks_overdue")} label="overdue tasks" /> overdue,{" "}
            <CountLink value={tasks.undated} href={href("tasks_undated")} label="tasks without a due date" /> without a due date
          </>
        }
      >
        <WorkloadTable people={report.workload} filters={filters} />
        <TableNote>This shows what people hold, not how well they work. A task can be blocked and overdue at once.</TableNote>
      </Section>

      <Section
        id="ai"
        title="AI results"
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/evaluation">
              <ChartNoAxesColumn aria-hidden />
              Open AI Evaluation
            </Link>
          </Button>
        }
      >
        <p className="px-5 py-4 text-muted-foreground">
          Accuracy, time and cost of the document AI are measured on synthetic test cases, separately from the records on this
          page.
        </p>
      </Section>
    </>
  );
}

function PeriodView({ report, filters }: ViewProps) {
  const { period, messages } = report;
  const href = (figure: FigureName) => recordsHref(figure, filters);
  const some = (figure: FigureName, value: number) => (value > 0 ? href(figure) : undefined);
  const note = `${formatDate(filters.from)} to ${formatDate(filters.to)}`;
  return (
    <>
      <section aria-label="Finished in this period">
        <MetricStrip>
          <Metric
            label="Applications completed"
            value={period.completed}
            note={
              period.completed_without_date > 0 ? `${period.completed_without_date} more with no recorded date` : "By the date it was recorded"
            }
            href={some("completed", period.completed)}
          />
          <Metric
            label="Tasks finished"
            value={period.tasks_finished}
            note={`${period.field_tasks_finished} of them field tasks`}
            href={some("tasks_finished", period.tasks_finished)}
          />
          <Metric
            label="Documents verified"
            value={period.documents_verified}
            note="By their last decision"
            href={some("period_verified", period.documents_verified)}
          />
          <Metric
            label="Documents rejected"
            value={period.documents_rejected}
            note="By their last decision"
            href={some("period_rejected", period.documents_rejected)}
          />
        </MetricStrip>
      </section>

      <Section id="weeks" title="Applications added and completed" note="Whole weeks, Monday to Sunday">
        <WeeklyChart weeks={report.weeks} filters={filters} />
      </Section>

      <Section id="time-by-stage" title="Time spent at each stage" note={note}>
        {period.stages.length === 0 ? (
          <p className="px-5 py-6 text-muted-foreground">No application moved to a new stage between these dates.</p>
        ) : (
          <DurationTable
            first="Stage"
            rows={period.stages.map(({ stage_code: stage, label, time }) => ({
              label, time, href: recordsHref("stage_time", filters, { stage }),
            }))}
          />
        )}
        <TableNote>
          Applications still waiting are not included, so a stuck stage can look fast here. Compare with “Where applications
          wait” under Now. Times need at least {MIN_RECORDS} records.
        </TableNote>
      </Section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Section id="time-to-finish" title="Time to review and finish" note={note}>
          <DurationTable
            first="Work"
            rows={[
              { label: "Upload to first review of a document", time: period.review_wait, href: href("review_time") },
              {
                label: "Adding a task to finishing it",
                time: period.task_time,
                href: href("task_time"),
                note: period.tasks_without_valid_time > 0 && (
                  <>
                    <CountLink
                      value={period.tasks_without_valid_time}
                      href={href("task_time_invalid")}
                      label="tasks left out"
                    />{" "}
                    left out: finished before they were added
                  </>
                ),
              },
            ]}
          />
          <TableNote>Waiting time by the clock, including nights and holidays. It is not hours of work.</TableNote>
        </Section>
        <Section id="messages" title="Customer messages" note={note}>
          <FigureList
            items={[
              { label: "Reviewed by a person", value: messages.reviewed, href: href("messages_reviewed") },
              {
                label: "Recorded as sent",
                value: messages.sent,
                note: "By the sending date staff entered. Not proof of delivery",
                href: href("messages_sent"),
              },
              {
                label: "Reviewed, not recorded as sent",
                value: messages.not_sent,
                href: href("messages_not_sent"),
                tone: "warning",
              },
              {
                label: "Customers with a message",
                value: messages.customers,
                note: "Each customer counts once",
                href: href("customers_messaged"),
              },
              {
                label: "Open applications with no message",
                value: messages.cases_without,
                note: "Nothing recorded as sent between these dates",
                href: href("cases_without_message"),
              },
            ]}
          />
        </Section>
      </div>
    </>
  );
}
