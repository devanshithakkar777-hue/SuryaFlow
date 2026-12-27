import { FileCheck } from "lucide-react";
import type { Metadata } from "next";
import { z } from "zod";
import { DataCell, DataRow, DataTable, RowArrow, RowLink } from "@/components/data-table";
import { Metric, MetricStrip } from "@/components/metric-strip";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { SearchForm } from "@/components/search-form";
import { SelectField } from "@/components/select-field";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatReference } from "@/lib/format";
import { listHref, pageParam, param, type SearchParams } from "@/lib/search-params";
import {
  countDocuments,
  DOCUMENT_PAGE_SIZE,
  listDocuments,
  listDocumentTypes,
  PROCESSING_STATES,
  REVIEW_STATES,
  type DocumentFilters,
  type DocumentRow,
} from "@/modules/document-intelligence/list";
import { documentStep } from "@/modules/document-intelligence/next-step";
import { listOfficeOptions } from "@/modules/identity/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Documents" };

const PROCESSING = {
  uploaded: { label: "Uploaded, not read" },
  processing: { label: "Reading now" },
  extracted: { label: "Values ready" },
  failed: { label: "Reading failed" },
  not_needed: { label: "No reading needed" },
} as const;
const REVIEW = {
  pending_review: { label: "To review" },
  verified: { label: "Verified" },
  rejected: { label: "Rejected" },
  superseded: { label: "Replaced" },
} as const;

const reviewFilter = z.enum(["current", ...REVIEW_STATES]).catch("pending_review");
const processingFilter = z.enum(["", ...PROCESSING_STATES]).catch("");
const options = <T extends string>(states: readonly T[], labels: Record<T, { label: string }>) =>
  states.map((value) => ({ value, label: labels[value].label }));

/** One badge only when somebody has to act. Everything else is plain text. */
function Step({ document }: { document: DocumentRow }) {
  const { tone, text, detail } = documentStep(document);
  return (
    <>
      {tone === "neutral" ? text : <Badge variant={tone}>{text}</Badge>}
      {detail && <span className="block text-xs text-muted-foreground max-lg:mt-0.5">{detail}</span>}
    </>
  );
}

export default async function DocumentsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireMember(OFFICE_ROLES);
  const params = await searchParams;
  const filters: DocumentFilters = {
    search: param(params, "q"),
    review: reviewFilter.parse(param(params, "review")),
    processing: processingFilter.parse(param(params, "processing")),
    type: param(params, "type"),
    ownerId: z.uuid().or(z.literal("")).catch("").parse(param(params, "owner")),
    needsAttention: param(params, "attention") === "1",
    page: pageParam(params),
  };
  const [{ documents, total }, counts, types, owners] = await Promise.all([
    listDocuments(filters),
    countDocuments(),
    listDocumentTypes(),
    listOfficeOptions(),
  ]);
  const filtered = Boolean(
    filters.search || filters.processing || filters.type || filters.ownerId || filters.needsAttention || filters.review !== "pending_review",
  );
  return (
    <>
      <PageHeader
        title="Documents"
        description="Check what arrived, resolve problems and decide. Most urgent first."
      />
      <MetricStrip className="mb-6">
        <Metric label="To review" value={counts.toReview} note="Wait for a person's decision" href="/documents" />
        <Metric
          label="Need attention"
          value={counts.needAttention}
          note="Problems or a failed reading"
          tone={counts.needAttention > 0 ? "danger" : "neutral"}
          href="/documents?review=current&attention=1"
        />
        <Metric label="Not read yet" value={counts.notRead} note="Values still to be read or typed" href="/documents?processing=uploaded" />
        <Metric label="Rejected" value={counts.rejected} note="Wait for a new copy" href="/documents?review=rejected" />
      </MetricStrip>
      <div className="surface overflow-clip">
        <SearchForm
          label="Find a document"
          placeholder="Customer, SF number, consumer number or file name"
          value={filters.search}
          clearHref={filtered ? "/documents" : undefined}
        >
          <div className="w-[calc(50%-0.375rem)] sm:w-36">
            <SelectField
              name="review"
              label="Review"
              defaultValue={filters.review}
              options={[...options(REVIEW_STATES, REVIEW), { value: "current", label: "All current" }]}
            />
          </div>
          <div className="w-[calc(50%-0.375rem)] sm:w-44">
            <SelectField
              name="processing"
              label="AI reading"
              placeholder="Any"
              defaultValue={filters.processing}
              options={options(PROCESSING_STATES, PROCESSING)}
            />
          </div>
          <div className="w-[calc(50%-0.375rem)] sm:w-44">
            <SelectField name="type" label="Type" placeholder="Any type" defaultValue={filters.type} options={types} />
          </div>
          <div className="w-[calc(50%-0.375rem)] sm:w-40">
            <SelectField name="owner" label="Responsible" placeholder="Anyone" defaultValue={filters.ownerId} options={owners} />
          </div>
          <label className="flex h-11 items-center gap-2 md:h-9">
            <input type="checkbox" name="attention" value="1" defaultChecked={filters.needsAttention} className="size-4 accent-primary" />
            Needs attention
          </label>
        </SearchForm>
        {documents.length === 0 ? (
          <EmptyState icon={FileCheck} title={filtered ? "No document matches" : "Nothing to review"}>
            {filtered ? "Change or clear the filters." : "Newly uploaded documents appear here."}
          </EmptyState>
        ) : (
          <>
            {filtered && (
              <p className="border-b px-5 py-2.5 text-xs text-muted-foreground" role="status">
                {total} found
              </p>
            )}
            <DataTable columns={["Document", "Customer", "What to do", "Uploaded", "Responsible"]}>
              {documents.map((document) => (
                <DataRow key={document.id}>
                  <DataCell>
                    <RowLink href={`/applications/${document.application_id}/documents?document=${document.id}`}>
                      {document.document_label}
                    </RowLink>
                    <span className="block truncate text-xs text-muted-foreground lg:max-w-64">{document.original_name}</span>
                  </DataCell>
                  <DataCell>
                    {document.customer_name}
                    <span className="block font-mono text-xs text-muted-foreground">{formatReference(document.reference_no)}</span>
                  </DataCell>
                  <DataCell>
                    <Step document={document} />
                  </DataCell>
                  <DataCell className="text-muted-foreground lg:whitespace-nowrap">
                    <span className="lg:hidden">Uploaded </span>
                    {formatDate(document.uploaded_at)}
                  </DataCell>
                  <DataCell className="text-muted-foreground">
                    <span className="lg:hidden">Responsible: </span>
                    {document.owner_name}
                  </DataCell>
                  <RowArrow />
                </DataRow>
              ))}
            </DataTable>
          </>
        )}
        <Pager
          page={filters.page}
          pageSize={DOCUMENT_PAGE_SIZE}
          total={total}
          hrefFor={(page) =>
            listHref("/documents", {
              q: filters.search,
              review: filters.review,
              processing: filters.processing,
              type: filters.type,
              owner: filters.ownerId,
              attention: filters.needsAttention ? 1 : "",
              page,
            })
          }
        />
      </div>
    </>
  );
}
