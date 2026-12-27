import { Bot } from "lucide-react";
import type { Metadata } from "next";
import { z } from "zod";
import { DataCell, DataRow, DataTable, RowArrow, RowLink } from "@/components/data-table";
import { LinkTabs } from "@/components/link-tabs";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { formatDateTime, formatReference } from "@/lib/format";
import { listHref, pageParam, param, type SearchParams } from "@/lib/search-params";
import { AI_HISTORY_PAGE_SIZE, listAiHistory } from "@/modules/ai-history/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "AI activity" };

const PATH = "/evaluation/history";
const TABS = [
  { value: "", label: "All" },
  { value: "succeeded", label: "Worked" },
  { value: "failed", label: "Failed" },
] as const;
const STATUS = { running: "Running", succeeded: "Worked", failed: "Failed" } as const;
const OUTCOMES = { used: "Used as written", edited: "Edited, then used", discarded: "Not used" } as const;

/** Names people know from the pages. A new kind of use shows its own code in words until it is added. */
const FEATURES: Record<string, string> = {
  document_reading: "Document reading",
  case_explanation: "Application summary",
  copilot_question: "Ask SuryaFlow: question",
  copilot_summary: "Ask SuryaFlow: summary",
};

const words = (code: string) => {
  const text = code.replaceAll("_", " ");
  return text[0].toUpperCase() + text.slice(1);
};

/** The column name, for phones, where the table head is hidden. */
const PhoneLabel = ({ children }: { children: string }) => <span className="mr-2 text-xs text-muted-foreground lg:hidden">{children}</span>;

export default async function AiHistoryPage({ searchParams }: { searchParams: SearchParams }) {
  await requireMember(OFFICE_ROLES);
  const params = await searchParams;
  const status = z.enum(["", "succeeded", "failed"]).catch("").parse(param(params, "status"));
  const page = pageParam(params);
  const { runs, total } = await listAiHistory({ status, page });
  return (
    <>
      <PageHeader
        back={{ href: "/evaluation", label: "AI Evaluation" }}
        title="AI activity"
        description="Every AI call in daily work, and what a person did with the result. Questions, answers and document contents are not kept here."
      />
      <div className="mb-4 flex">
        <LinkTabs
          label="AI activity"
          tabs={TABS.map((tab) => ({ href: listHref(PATH, { status: tab.value }), label: tab.label, active: tab.value === status }))}
        />
      </div>
      <div className="surface overflow-clip">
        {runs.length === 0 ? (
          <EmptyState icon={Bot} title="No AI activity">AI calls appear here as soon as someone uses AI.</EmptyState>
        ) : (
          <DataTable
            columns={["Used for", "Result", "Person's decision", "Time", "Tokens in, out", "Estimated price", "When"]}
          >
            {runs.map((run) => {
              const href =
                run.application_id &&
                `/applications/${run.application_id}${run.document_id ? `/documents?document=${run.document_id}` : ""}`;
              const name = FEATURES[run.feature ?? ""] ?? words(run.feature ?? "unknown");
              return (
                <DataRow key={run.id}>
                  <DataCell>
                    {href ? <RowLink href={href}>{name}</RowLink> : <span className="font-medium">{name}</span>}
                    {run.reference_no !== null && (
                      <span className="block font-mono text-xs text-muted-foreground">{formatReference(run.reference_no)}</span>
                    )}
                  </DataCell>
                  <DataCell>
                    {run.status === "failed" ? <Badge variant="danger">Failed</Badge> : STATUS[run.status ?? "running"]}
                    {run.error_code && <span className="mt-1 block text-xs text-muted-foreground">{words(run.error_code)}</span>}
                  </DataCell>
                  <DataCell>
                    {run.outcome
                      ? OUTCOMES[run.outcome]
                      : run.values_reviewed
                        ? `${run.values_changed} of ${run.values_reviewed} reviewed values changed`
                        : run.status === "succeeded"
                          ? "Not decided yet"
                          : ""}
                  </DataCell>
                  <DataCell className="tabular-nums">
                    <PhoneLabel>Time</PhoneLabel>
                    {run.duration_ms === null ? "Not measured" : `${(run.duration_ms / 1000).toFixed(1)} s`}
                    <span className="ml-2 text-xs text-muted-foreground lg:ml-0 lg:block">{run.model}</span>
                  </DataCell>
                  <DataCell className="tabular-nums">
                    <PhoneLabel>Tokens in, out</PhoneLabel>
                    {run.input_tokens === null || run.output_tokens === null
                      ? "Not measured"
                      : `${run.input_tokens.toLocaleString("en-IN")}, ${run.output_tokens.toLocaleString("en-IN")}`}
                  </DataCell>
                  <DataCell className="tabular-nums">
                    <PhoneLabel>Estimated price</PhoneLabel>
                    {run.cost_usd === null ? "Not known" : `USD ${Number(run.cost_usd).toFixed(4)}`}
                  </DataCell>
                  <DataCell className="whitespace-nowrap">
                    {run.created_at && formatDateTime(run.created_at)}
                    <span className="block text-xs text-muted-foreground">{run.requester_name ?? "SuryaFlow"}</span>
                  </DataCell>
                  {href ? <RowArrow /> : <td className="hidden lg:table-cell" />}
                </DataRow>
              );
            })}
          </DataTable>
        )}
        <Pager page={page} pageSize={AI_HISTORY_PAGE_SIZE} total={total} hrefFor={(next) => listHref(PATH, { status, page: next })} />
      </div>
    </>
  );
}
