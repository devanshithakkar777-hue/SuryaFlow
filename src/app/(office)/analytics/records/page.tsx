import { ListChecks } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { EmptyState } from "@/components/states";
import { formatDate } from "@/lib/format";
import { listHref, pageParam, param, type SearchParams } from "@/lib/search-params";
import { RecordList } from "@/modules/analytics/components/record-list";
import { figureInfo, filterParams, isFigure, recordsHref } from "@/modules/analytics/figures";
import { listFigureRecords, readFilters, RECORDS_PAGE_SIZE } from "@/modules/analytics/queries";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Records behind a figure" };

/** The records one analytics figure counts, under the same filters. */
export default async function RecordsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireMember(["owner"]);
  const params = await searchParams;
  const figure = param(params, "figure");
  if (!isFigure(figure)) notFound();
  const { filters, problems, people, utilities, stages } = await readFilters(params);
  const stage = stages.find((item) => item.value === param(params, "stage"));
  if ((param(params, "stage") || figure === "stage_time") && !stage) notFound();
  const nobody = param(params, "nobody") === "1";
  const page = pageParam(params);
  const { records, total } = await listFigureRecords(filters, { figure, stage: stage?.value ?? "", nobody, page });

  const info = figureInfo(figure);
  const isPeriod = info.basis === "period";
  const labelOf = (options: { value: string; label: string }[], value: string) =>
    options.find((option) => option.value === value)?.label;
  const applied = [
    stage && `Stage: ${stage.label}`,
    (isPeriod || figure === "cases_without_message") && `${formatDate(filters.from)} to ${formatDate(filters.to)}`,
    nobody ? "Nobody assigned" : filters.personId && `Person: ${labelOf(people, filters.personId)}`,
    !isPeriod && filters.status && (filters.status === "open" ? "Open only" : "On hold only"),
    filters.utility && `DISCOM: ${labelOf(utilities, filters.utility)}`,
  ].filter(Boolean);
  // A page past the end has no rows and so no total.
  const count = records.length === 0 && page > 1 ? null : total;
  return (
    <>
      <PageHeader
        title={info.title}
        description={[count !== null && `${count} ${count === 1 ? "record" : "records"}`, ...applied].filter(Boolean).join(" · ")}
        back={{
          href: listHref("/analytics", {
            view: isPeriod || figure === "cases_without_message" ? "period" : "", ...filterParams(filters),
          }),
          label: "Analytics",
        }}
      />
      <div className="surface overflow-clip">
        <p className="max-w-prose px-5 py-4">
          <span className="font-medium">What is counted: </span>
          <span className="text-muted-foreground">{info.counts}</span>
        </p>
        {problems.length > 0 && (
          <p role="alert" className="border-t px-5 py-3 text-destructive">
            {problems.join(" ")}
          </p>
        )}
        <div className="border-t">
          {records.length === 0 ? (
            <EmptyState icon={ListChecks} title={page > 1 ? "No more records" : "No record matches now"}>
              {page > 1 ? "Go back to an earlier page." : "The records may have changed since the figure was shown."}
            </EmptyState>
          ) : (
            <RecordList figure={figure} records={records} />
          )}
        </div>
        <Pager
          page={page}
          pageSize={RECORDS_PAGE_SIZE}
          total={total}
          hrefFor={(target) => recordsHref(figure, filters, { stage: stage?.value, nobody, page: target })}
        />
      </div>
    </>
  );
}
