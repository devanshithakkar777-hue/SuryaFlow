import { ArrowRight, ChartNoAxesColumn, FolderOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Disclosure } from "@/components/disclosure";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { formatDate, formatDateTime, todayInIndia } from "@/lib/format";
import { listHref, param, type SearchParams } from "@/lib/search-params";
import { DurationTable } from "@/modules/analytics/components/duration-table";
import { FigureList } from "@/modules/analytics/components/figure-list";
import { FilterForm } from "@/modules/analytics/components/filter-form";
import { StageTable } from "@/modules/analytics/components/stage-table";
import { WeeklyChart } from "@/modules/analytics/components/weekly-chart";
import { WorkloadTable } from "@/modules/analytics/components/workload-table";
import { parseFilters } from "@/modules/analytics/filters";
import { getAnalyticsReport, listUtilityOptions } from "@/modules/analytics/queries";
import { findFocus, formatDays, MIN_RECORDS, type Focus } from "@/modules/analytics/report";
import { listTeam } from "@/modules/identity/queries";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Analytics" };

export default async function AnalyticsPage({ searchParams }: { searchParams: SearchParams }) {
  const member = await requireMember(["owner"]);
  const [params, team, utilities] = await Promise.all([searchParams, listTeam(), listUtilityOptions()]);
  const today = todayInIndia();
  const raw = {
    from: param(params, "from"),
    to: param(params, "to"),
    person: param(params, "person"),
    status: param(params, "status"),
    discom: param(params, "discom"),
  };
  const { filters, problems } = parseFilters(raw, {
    today,
    people: team.map((person) => person.id),
    utilities: utilities.map((utility) => utility.value),
  });
  const report = await getAnalyticsReport(filters);
  const { current, documents, tasks, field, site_evidence: evidence, period } = report;
  const header = (
    <PageHeader
      title="Analytics"
      description={`${member.isDemo ? "Synthetic demonstration records, not a real company’s results. Counted" : "Counted from your records"} at ${formatDateTime(new Date().toISOString())}`}
    />
  );
  const filtered = Object.values(raw).some(Boolean);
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
                <Link href="/applications/new">Add an application</Link>
              </Button>
            }
          >
            Figures appear once applications, documents and tasks are recorded.
          </EmptyState>
        </div>
      </>
    );
  }

  // The lists cannot filter by DISCOM, and tasks cannot be filtered by case status. A figure links
  // to its records only when the list can show the same set.
  const exactLists = !filters.utility && !filters.status;
  const stageHref = (stage: string) => listHref("/applications", { stage, owner: filters.personId });
  const taskHref = (person: string) => listHref("/tasks", { person });
  const focusHref = (item: Focus) => {
    if (item.target === "slow") return "#time-by-stage";
    if (!exactLists) return undefined;
    if (item.target === "stage") return stageHref(item.value);
    if (item.target === "overdue") return listHref("/tasks", { show: "overdue", person: item.value });
    return filters.personId ? undefined : "/documents";
  };
  const focus = findFocus(report);
  const onHold = filters.status === "on_hold";
  const periodNote = `${formatDate(filters.from)} to ${formatDate(filters.to)}`;

  return (
    <>
      {header}
      <div className="space-y-6">
        <FilterForm
          filters={filters}
          today={today}
          people={team.map((person) => ({ value: person.id, label: person.full_name }))}
          utilities={utilities}
          problems={problems}
          filtered={filtered}
        />

        {focus.length > 0 && (
          <Section id="focus" title="Where to look first" note="From fixed rules, not a prediction">
            <ul className="divide-y">
              {focus.map((item) => {
                const href = focusHref(item);
                return (
                  <li key={item.target} className="flex items-center justify-between gap-4 px-5 py-3">
                    <div>
                      <p className="font-medium">{item.title}</p>
                      <p className="text-muted-foreground">{item.detail}</p>
                    </div>
                    {href && (
                      <Link href={href} className="link inline-flex min-h-11 shrink-0 items-center gap-1 md:min-h-0">
                        Open<span className="sr-only">: {item.title}</span>
                        <ArrowRight className="size-3.5" aria-hidden />
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </Section>
        )}

        <Section id="stages" title="Where cases wait now" note="Days since the stage was reached, open cases only">
          <StageTable stages={report.stages} hrefFor={exactLists ? stageHref : undefined} />
        </Section>

        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Section id="applications" title="Active applications now" note="A case can be in more than one line">
            <FigureList
              items={[
                { label: "Active", value: current.active, note: "Open or on hold" },
                ...(onHold
                  ? []
                  : [
                      { label: "Need attention", value: current.needs_attention, note: "At least one recorded reason" },
                      {
                        label: "No recent progress",
                        value: current.no_recent_progress,
                        note: "Past the company’s limit. Included in the line above",
                      },
                      {
                        label: "Waiting for documents",
                        value: current.awaiting_documents,
                        note: "A document for the next stage is missing or rejected",
                      },
                      {
                        label: "Ready for an official update",
                        value: current.awaiting_official_update,
                        note: "Documents are verified. Staff must check outside SuryaFlow and record the next official stage",
                      },
                    ]),
              ]}
            />
            {onHold && (
              <p className="border-t px-5 py-3 text-muted-foreground">
                Attention and missing documents are not checked while a case is on hold.
              </p>
            )}
          </Section>
          <Section id="documents" title="Documents now" note="Latest files of active applications">
            <FigureList
              items={[
                {
                  label: "Waiting for review",
                  value: documents.waiting,
                  note:
                    documents.oldest_waiting_days === null
                      ? undefined
                      : `Oldest: ${formatDays(documents.oldest_waiting_days)}`,
                },
                { label: "Verified by our staff", value: documents.verified, note: "Not an official approval" },
                {
                  label: "Verified, but no longer matching",
                  value: documents.mismatched,
                  note: "A detail changed or a serious difference was found later",
                },
                { label: "Rejected", value: documents.rejected },
                { label: "Need a new file", value: documents.need_replacement, note: "Rejected, with no newer file" },
                {
                  label: "Applications with a document problem",
                  value: documents.applications_with_problems,
                  note: "Each application counts once",
                },
              ]}
            />
          </Section>
        </div>

        <Section
          id="workload"
          title="Who holds the work now"
          note={`${tasks.unfinished} unfinished, ${tasks.blocked} blocked, ${tasks.overdue} overdue, ${tasks.undated} without a due date`}
        >
          <WorkloadTable people={report.workload} hrefFor={exactLists ? taskHref : undefined} />
          <p className="border-t bg-muted/50 px-5 py-3 text-xs text-muted-foreground">
            This shows what people hold, not how well they work. A task can be blocked and overdue at once.
          </p>
        </Section>

        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Section id="field" title="Field work now" note="Part of the tasks above">
            <FigureList
              items={[
                {
                  label: "Assigned to technicians",
                  value: field.unfinished,
                  note: `${field.to_do} to do, ${field.in_progress} in progress, ${field.blocked} blocked`,
                },
                { label: "Overdue", value: field.overdue },
                { label: "Due in the next 7 days", value: field.due_soon, note: "By due date. Visit dates are not recorded" },
                ...(onHold
                  ? []
                  : [
                      { label: "Site photos not uploaded", value: evidence.missing, note: "Needed for the next stage" },
                      { label: "Site photos rejected", value: evidence.rejected },
                      { label: "Site photos waiting for review", value: evidence.waiting },
                    ]),
              ]}
            />
          </Section>
          <Section id="finished" title="Finished in this period" note={periodNote}>
            <FigureList
              items={[
                {
                  label: "Applications completed",
                  value: period.completed,
                  note:
                    period.completed_without_date > 0
                      ? `${period.completed_without_date} more completed with no recorded date`
                      : undefined,
                },
                { label: "Documents verified", value: period.documents_verified },
                { label: "Documents rejected", value: period.documents_rejected },
                {
                  label: "Tasks finished",
                  value: period.tasks_finished,
                  note: `${period.field_tasks_finished} by technicians`,
                },
              ]}
            />
          </Section>
        </div>

        <Section id="time-by-stage" title="Time spent at each stage" note={periodNote}>
          {period.stages.length === 0 ? (
            <p className="px-5 py-6 text-muted-foreground">No case moved to a new stage between these dates.</p>
          ) : (
            <DurationTable first="Stage" rows={period.stages.map(({ label, time }) => ({ label, time }))} />
          )}
          <p className="border-t bg-muted/50 px-5 py-3 text-xs text-muted-foreground">
            Cases still waiting are not included, so a stuck stage can look fast here. Compare with “Where cases wait
            now”. Averages need at least {MIN_RECORDS} records.
          </p>
        </Section>

        <Section id="time-to-finish" title="Time to review and finish" note={periodNote}>
          <DurationTable
            first="Work"
            rows={[
              { label: "Upload to first review of a document", time: period.review_wait },
              {
                label: "Creating a task to finishing it",
                time: period.task_time,
                note:
                  period.tasks_without_valid_time > 0
                    ? `${period.tasks_without_valid_time} left out: finish time is before the creation time`
                    : undefined,
              },
            ]}
          />
          <p className="border-t bg-muted/50 px-5 py-3 text-xs text-muted-foreground">
            Waiting time by the clock, including nights and holidays. It is not hours of work.
          </p>
        </Section>

        <Section id="weeks" title="Added and completed by week" note="Whole weeks, Monday to Sunday">
          <WeeklyChart weeks={report.weeks} />
        </Section>

        <Section id="ai" title="AI results">
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
            <p className="max-w-xl text-muted-foreground">
              Accuracy, time and cost of the document AI are measured on synthetic test cases, separately from the
              customer records on this page.
            </p>
            <Button asChild variant="outline">
              <Link href="/evaluation">
                <ChartNoAxesColumn aria-hidden />
                Open AI Evaluation
              </Link>
            </Button>
          </div>
        </Section>

        <div className="surface overflow-clip">
          <Disclosure label="How the filters and figures work">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Figures marked “now” ignore the period. They show the records as they are at this moment.</li>
              <li>The status filter changes only the figures marked “now”.</li>
              <li>
                The person filter uses the person responsible for the case for applications and documents, and the person
                assigned for tasks.
              </li>
              <li>Time at a stage uses the dates staff entered. Everything else uses the time SuryaFlow saved the record.</li>
              <li>Cases caught up from old records, and stages that were moved back, are left out of time by stage.</li>
              <li>Official stages are what your staff recorded. SuryaFlow does not read any government portal.</li>
            </ul>
          </Disclosure>
        </div>
      </div>
    </>
  );
}
