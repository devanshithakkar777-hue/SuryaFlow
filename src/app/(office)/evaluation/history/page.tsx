import { Bot } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { LinkTabs } from "@/components/link-tabs";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
const STATUS = {
  running: { label: "Running", variant: "neutral" },
  succeeded: { label: "Worked", variant: "success" },
  failed: { label: "Failed", variant: "danger" },
} as const;
const OUTCOMES = { used: "Used as written", edited: "Edited, then used", discarded: "Not used" } as const;

const words = (code: string) => {
  const text = code.replaceAll("_", " ");
  return text[0].toUpperCase() + text.slice(1);
};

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
          <Table>
            <TableHeader>
              <TableRow>
                {["When", "Used for", "Result", "Person's decision", "Time", "Tokens in, out", "Estimated price"].map((head) => (
                  <TableHead key={head}>{head}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {runs.map((run) => {
                const href =
                  run.application_id &&
                  `/applications/${run.application_id}${run.document_id ? `/documents?document=${run.document_id}` : ""}`;
                const state = STATUS[run.status ?? "running"];
                return (
                  <TableRow key={run.id}>
                    <TableCell>
                      {run.created_at && formatDateTime(run.created_at)}
                      <span className="block text-xs text-muted-foreground">{run.requester_name ?? "SuryaFlow"}</span>
                    </TableCell>
                    <TableCell>
                      {words(run.feature ?? "unknown")}
                      {href && run.reference_no !== null && (
                        <Link href={href} className="link block font-mono text-xs">
                          {formatReference(run.reference_no)}
                        </Link>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={state.variant}>{state.label}</Badge>
                      {run.error_code && <span className="mt-1 block text-xs text-muted-foreground">{words(run.error_code)}</span>}
                    </TableCell>
                    <TableCell>
                      {run.outcome
                        ? OUTCOMES[run.outcome]
                        : run.values_reviewed
                          ? `${run.values_changed} of ${run.values_reviewed} reviewed values changed`
                          : run.status === "succeeded"
                            ? "Not decided yet"
                            : ""}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {run.duration_ms === null ? "Not measured" : `${(run.duration_ms / 1000).toFixed(1)} s`}
                      <span className="block text-xs text-muted-foreground">{run.model}</span>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {run.input_tokens === null || run.output_tokens === null
                        ? "Not measured"
                        : `${run.input_tokens.toLocaleString("en-IN")}, ${run.output_tokens.toLocaleString("en-IN")}`}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {run.cost_usd === null ? "Not known" : `USD ${Number(run.cost_usd).toFixed(4)}`}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
        <Pager page={page} pageSize={AI_HISTORY_PAGE_SIZE} total={total} hrefFor={(next) => listHref(PATH, { status, page: next })} />
      </div>
    </>
  );
}
