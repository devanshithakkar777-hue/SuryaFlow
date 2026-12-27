import { CircleCheckBig, History, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { FilterToolbar } from "@/components/filter-toolbar";
import { LinkTabs } from "@/components/link-tabs";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { SelectField } from "@/components/select-field";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { formatDateTime, todayInIndia } from "@/lib/format";
import { listHref, pageParam, param, type SearchParams } from "@/lib/search-params";
import { listStageOptions } from "@/modules/applications/queries";
import { listPeopleOptions } from "@/modules/identity/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { CaseCard, type OpenForm } from "@/modules/monitoring/components/case-card";
import {
  getMonitoringCounts,
  listMonitoredCases,
  MONITORING_PAGE_SIZE,
  refreshReasonLog,
  VIEWS,
  type MonitoringFilters,
} from "@/modules/monitoring/queries";
import { CONDITION_CODES, CONDITION_NAMES } from "@/modules/monitoring/rules";

export const metadata: Metadata = { title: "Monitoring" };

const DAY = 86_400_000;
const EMPTY: Record<MonitoringFilters["view"], { title: string; text: string }> = {
  act: { title: "Nothing needs attention", text: "Cases appear here as soon as one of the rules applies." },
  blocked: { title: "No case is blocked", text: "A case shows here when a task, document or problem stops it." },
  aside: { title: "Nothing is set aside", text: "Reasons you set aside stay here until their date." },
};

export default async function MonitoringPage({ searchParams }: { searchParams: SearchParams }) {
  await requireMember(OFFICE_ROLES);
  const params = await searchParams;
  const filters: MonitoringFilters = {
    view: z.enum(VIEWS).catch("act").parse(param(params, "view")),
    reason: z.enum([...CONDITION_CODES, ""]).catch("").parse(param(params, "reason")),
    responsibleId: z.uuid().or(z.literal("")).catch("").parse(param(params, "person")),
    stage: param(params, "stage"),
    page: pageParam(params),
  };
  const open: OpenForm = {
    applicationId: param(params, "case"),
    key: param(params, "key"),
    form: param(params, "form") === "task" ? "task" : "aside",
  };
  const [counts, { cases, total }, stages, people] = await Promise.all([
    getMonitoringCounts(),
    listMonitoredCases(filters),
    listStageOptions(),
    listPeopleOptions(),
    // Time alone can start a reason. Writes down what is new since the last look.
    refreshReasonLog(),
  ]);
  // A page past the end must not read as "nothing needs attention".
  const query = { view: filters.view, reason: filters.reason, person: filters.responsibleId, stage: filters.stage };
  if (cases.length === 0 && filters.page > 1) redirect(listHref("/monitoring", query));
  const now = new Date();
  const dates = { today: todayInIndia(now), earliest: todayInIndia(new Date(+now + DAY)), latest: todayInIndia(new Date(+now + 14 * DAY)) };
  const filtered = Boolean(filters.reason || filters.responsibleId || filters.stage);
  const tab = (view: MonitoringFilters["view"], label: string) => ({
    href: listHref("/monitoring", { ...query, view }),
    label,
    active: filters.view === view,
  });

  return (
    <>
      <PageHeader
        title="Monitoring"
        description={`${counts.act} ${counts.act === 1 ? "case needs" : "cases need"} attention, ${counts.onTrack} on track. Checked ${formatDateTime(now.toISOString())}`}
        actions={
          <Button asChild variant="outline">
            <Link href="/monitoring/history">
              <History aria-hidden />
              Reasons over time
            </Link>
          </Button>
        }
      />
      <div className="mb-4 flex">
        <LinkTabs
          label="Cases to show"
          tabs={[
            tab("act", `To act on (${counts.act})`),
            tab("blocked", `Blocked (${counts.blocked})`),
            tab("aside", `Set aside (${counts.aside})`),
          ]}
        />
      </div>
      <div className="surface overflow-clip">
        <FilterToolbar action="/monitoring" label="Filter the cases">
          <input type="hidden" name="view" value={filters.view} />
          <div className="w-full sm:w-56">
            <SelectField
              name="reason"
              label="Reason"
              placeholder="Any reason"
              defaultValue={filters.reason}
              options={CONDITION_CODES.map((value) => ({ value, label: CONDITION_NAMES[value] }))}
            />
          </div>
          <div className="w-[calc(50%-0.375rem)] sm:w-48">
            <SelectField name="person" label="Responsible" placeholder="Anyone" defaultValue={filters.responsibleId} options={people} />
          </div>
          <div className="w-[calc(50%-0.375rem)] sm:w-48">
            <SelectField name="stage" label="Stage" placeholder="Any stage" defaultValue={filters.stage} options={stages} />
          </div>
          <noscript>
            <Button type="submit" variant="outline">
              Show
            </Button>
          </noscript>
          {filtered && (
            <Button asChild variant="ghost">
              <Link href={listHref("/monitoring", { view: filters.view })}>Clear</Link>
            </Button>
          )}
        </FilterToolbar>
        {cases.length === 0 ? (
          filtered ? (
            <EmptyState icon={SearchX} title="No case matches">
              Change or clear the filters.
            </EmptyState>
          ) : (
            <EmptyState icon={CircleCheckBig} title={EMPTY[filters.view].title}>
              {EMPTY[filters.view].text}
            </EmptyState>
          )
        ) : (
          <ul className="divide-y">
            {cases.map((item) => (
              <CaseCard
                key={item.id}
                item={item}
                people={people}
                open={open}
                dates={dates}
                hrefFor={(form) =>
                  listHref("/monitoring", {
                    ...query,
                    page: filters.page,
                    ...(form && { case: form.applicationId, key: form.key, form: form.form }),
                  })
                }
              />
            ))}
          </ul>
        )}
        <Pager
          page={filters.page}
          pageSize={MONITORING_PAGE_SIZE}
          total={total}
          hrefFor={(page) => listHref("/monitoring", { ...query, page })}
        />
      </div>
      <p className="mt-4 max-w-3xl text-xs text-muted-foreground">
        Fixed rules find these cases from what your team recorded. SuryaFlow cannot see the National Portal, so nothing
        here is an official decision. In loan cases
        the installation limit starts with the first loan payment, once somebody records it.{" "}
        <Link href="/settings/monitoring" className="underline">
          See the limits
        </Link>
      </p>
    </>
  );
}
