import { BadgeCheck, Clock, FileText, FileX, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Disclosure } from "@/components/disclosure";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate, formatReference, todayInIndia } from "@/lib/format";
import { cn } from "@/lib/utils";
import { isLiveStatus } from "@/modules/applications/labels";
import { checkCase, DOCUMENT_LABELS } from "@/modules/document-intelligence/checks";
import { compareDocument, type ComparisonRow } from "@/modules/document-intelligence/comparison";
import { ComparisonTable } from "@/modules/document-intelligence/components/comparison-table";
import { DocumentDecision } from "@/modules/document-intelligence/components/document-decision";
import { DocumentPreview } from "@/modules/document-intelligence/components/document-preview";
import { DocumentUpload } from "@/modules/document-intelligence/components/document-upload";
import { FieldReview } from "@/modules/document-intelligence/components/field-review";
import { FindingReview } from "@/modules/document-intelligence/components/finding-review";
import { HistoryList } from "@/modules/document-intelligence/components/history-list";
import { ReadingActions } from "@/modules/document-intelligence/components/reading-actions";
import { RemoveFile } from "@/modules/document-intelligence/components/remove-file";
import { ReopenReview } from "@/modules/document-intelligence/components/reopen-review";
import { ReviewProgress } from "@/modules/document-intelligence/components/review-progress";
import { EXTRACTABLE_TYPES, FIELDS_BY_TYPE, type FieldKey } from "@/modules/document-intelligence/extraction-contract";
import { isReading } from "@/modules/document-intelligence/history";
import { reviewSteps } from "@/modules/document-intelligence/next-step";
import { describeExtractionError } from "@/modules/document-intelligence/model";
import {
  createFileLink,
  getDocumentHistory,
  getReviewCase,
  type DocumentHistory,
  type ReviewCase,
  type ReviewedDocument,
} from "@/modules/document-intelligence/queries";
import { isExtractable, toCheckedDocuments, toRecord } from "@/modules/document-intelligence/service";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Review documents" };

const STATUS = {
  pending_review: { label: "To review", icon: Clock, tone: "text-muted-foreground" },
  verified: { label: "Verified", icon: BadgeCheck, tone: "text-success" },
  rejected: { label: "Rejected", icon: X, tone: "text-destructive" },
  superseded: { label: "Replaced", icon: FileText, tone: "text-muted-foreground" },
} as const;

type ReviewProps = {
  document: ReviewedDocument;
  findings: ReviewCase["findings"];
  comparison: ComparisonRow[];
  history: DocumentHistory | null;
  /** Whether this member may put a verified document back in review. */
  canReopen: boolean;
  /** Owners may delete stored files. */
  isOwner: boolean;
};

/** The selected document beside the application, using the same rules as the stored problems. */
function comparisonFor(document: ReviewedDocument, { application, documents }: ReviewCase): ComparisonRow[] {
  if (!isExtractable(document.document_type)) return [];
  const checked = toCheckedDocuments(
    documents
      .filter((candidate) => candidate.status === "pending_review" || candidate.status === "verified")
      .map((candidate) => ({
        ...candidate,
        extraction_runs: candidate.extraction_runs.filter((run) => run.status === "succeeded"),
      })),
  );
  if (!checked.some(({ id }) => id === document.id)) return [];
  const record = toRecord(application);
  const cases = checked.map((candidate) => candidate.checked);
  return compareDocument(document.document_type, record, cases, checkCase(record, cases, todayInIndia()));
}

function DocumentReview({ document, findings, comparison, history, canReopen, isOwner }: ReviewProps) {
  const extractable = isExtractable(document.document_type) ? document.document_type : null;
  const editable = document.status === "pending_review";
  const latest = document.extraction_runs[0];
  const reading = isReading(latest);
  const failed = latest?.status === "failed" || (latest?.status === "running" && !reading);
  const run = document.extraction_runs.find((candidate) => candidate.status === "succeeded");
  const typed = run?.provider === "manual";
  const wrongType = extractable !== null && run !== undefined && run.detected_type !== extractable;
  const observations = (run?.raw_output as { observations?: { detail: string }[] } | null)?.observations ?? [];
  const order: readonly FieldKey[] = extractable ? FIELDS_BY_TYPE[extractable] : [];
  const fields = [...(run?.extracted_fields ?? [])].sort(
    (a, b) => order.indexOf(a.field_key as FieldKey) - order.indexOf(b.field_key as FieldKey),
  );
  const unreviewed = fields.filter((field) => field.review === "pending").length;
  const blocked = findings.some((finding) => finding.severity === "blocker" && finding.status !== "dismissed");
  const waitingFor = !extractable
    ? null
    : !run
      ? "To verify, first read the document or type its values."
      : blocked
        ? "To verify, resolve each serious problem: correct the value, or dismiss it with a reason."
        : unreviewed > 0
          ? `To verify, review ${unreviewed} more ${unreviewed === 1 ? "value" : "values"}.`
          : null;

  return (
    <div className="min-w-0 space-y-5">
      {editable && extractable && (
        <ReviewProgress
          steps={reviewSteps({
            hasValues: run !== undefined,
            reading,
            values: fields.length,
            unreviewed,
            blocked,
            decided: false,
          })}
        />
      )}
      {!editable && (
        <div className="surface space-y-3 px-5 py-4">
          <p className="font-medium">
            {STATUS[document.status].label}
            {document.reviewer && ` by ${document.reviewer.full_name}`}
            {document.reviewed_at && ` on ${formatDate(document.reviewed_at)}`}
            {document.rejection_reason && `: ${document.rejection_reason}`}
          </p>
          {document.status === "verified" && blocked && (
            <p className="text-destructive">
              A serious problem was found after this was verified, so it does not count for the next stage. Correct the
              application, dismiss the problem with a reason, or replace the document.
            </p>
          )}
          {document.status === "verified" && canReopen && <ReopenReview documentId={document.id} />}
        </div>
      )}
      {editable && document.reopen_reason && (
        <p className="surface px-5 py-4">
          <span className="font-medium">Review reopened:</span> {document.reopen_reason}
        </p>
      )}
      {run && (
        <Section id="problems" title="Problems found" note="From fixed checks, not from the AI">
          <FindingReview findings={findings} />
        </Section>
      )}
      {extractable && (
        <Section
          id="values"
          title="Values on the document"
          note={
            run &&
            (typed ? (
              "Typed by hand"
            ) : (
              <span className="flex flex-wrap items-center gap-2">
                <Badge variant="ai">Read by AI</Badge>
                {`${run.model}, ${((run.duration_ms ?? 0) / 1000).toFixed(1)} s`}
              </span>
            ))
          }
        >
          {failed && (
            <p role="alert" className="border-b bg-warning-surface px-5 py-3 text-warning">
              The last reading failed. {describeExtractionError(latest.error_code)}
            </p>
          )}
          {reading && <p className="border-b px-5 py-3">Reading now. Reload in a few seconds.</p>}
          {observations.length > 0 && (
            <p className="border-b px-5 py-3 text-muted-foreground">
              Image quality: {observations.map((observation) => observation.detail).join(" ")}
            </p>
          )}
          {wrongType ? (
            <p className="px-5 py-4 text-muted-foreground">
              No {DOCUMENT_LABELS[extractable].toLowerCase()} values were read. If this is the right document, type them by hand.
            </p>
          ) : (
            run && <FieldReview key={run.id} fields={fields} typed={typed} editable={editable} />
          )}
          {editable && !reading && (
            <div className={cn(run && "border-t")}>
              <ReadingActions documentId={document.id} again={run !== undefined} manual={!run || wrongType} />
            </div>
          )}
        </Section>
      )}
      {comparison.length > 0 && (
        <Section id="comparison" title="Compared with the application" note="Fixed rules, not the AI">
          <ComparisonTable rows={comparison} />
        </Section>
      )}
      {editable && (
        <div className="z-10 rounded-[10px] md:sticky md:bottom-4 md:shadow-raised">
          <Section id="decision" title="Decision">
            <DocumentDecision documentId={document.id} waitingFor={waitingFor} />
          </Section>
        </div>
      )}
      {history && (
        <section className="surface overflow-clip" aria-label="History">
          <Disclosure label="History of this document">
            <div className="surface -m-1 overflow-clip">
              <HistoryList history={history} canRemove={isOwner} />
            </div>
          </Disclosure>
        </section>
      )}
    </div>
  );
}

export default async function ReviewPage({
  params,
  searchParams,
}: PageProps<"/applications/[applicationId]/documents">) {
  const member = await requireMember(OFFICE_ROLES);
  const { applicationId } = await params;
  if (!z.uuid().safeParse(applicationId).success) notFound();
  const data = await getReviewCase(applicationId);
  if (!data) notFound();

  const { application, documents, findings, types } = data;
  const isLive = isLiveStatus(application.status);
  const wanted = (await searchParams).document;
  const selected =
    documents.find((document) => document.id === wanted) ??
    documents.find((document) => document.status === "pending_review") ??
    documents[0];
  const [url, history] = selected
    ? await Promise.all([selected.file_removal_at ? null : createFileLink(selected.storage_path), getDocumentHistory(applicationId, selected.id)])
    : [null, null];
  const isOwner = member.role === "owner";
  // The database has the last word. This only avoids offering what it would refuse.
  const canRemove = isOwner && selected && !selected.file_deleted_at && !(isLive && selected.status === "verified");
  const present = new Set(
    documents.filter((document) => document.status !== "rejected").map((document) => document.document_type),
  );
  const missing = EXTRACTABLE_TYPES.filter((type) => !present.has(type));

  return (
    <>
      <PageHeader
        back={{ href: `/applications/${applicationId}`, label: "Application" }}
        title={`Documents of ${application.customers.full_name}`}
        actions={
          isLive && (
            <Button asChild variant="outline">
              <a href="#upload">Add a document</a>
            </Button>
          )
        }
        description={`${formatReference(application.reference_no)} · Consumer number ${application.consumer_number} · ${application.utilities.name} · PIN ${application.site_pincode}`}
      />
      <nav aria-label="Documents" className="mb-6 flex gap-2.5 max-md:-mx-4 max-md:overflow-x-auto max-md:px-4 max-md:py-1 md:flex-wrap">
        {documents.map((document) => {
          const open = findings.filter((finding) => finding.document_id === document.id && finding.status === "open").length;
          const { label, icon: Icon, tone } = STATUS[document.status];
          return (
            <Link
              key={document.id}
              href={`/applications/${applicationId}/documents?document=${document.id}`}
              aria-current={document.id === selected?.id ? "page" : undefined}
              className="surface focus-ring flex min-h-14 max-w-72 shrink-0 flex-col justify-center gap-0.5 px-4 py-2 transition-[border-color,box-shadow] hover:border-border-strong aria-[current]:border-primary aria-[current]:ring-1 aria-[current]:ring-primary"
            >
              <span className="truncate font-medium">{document.document_types.label}</span>
              <span className={cn("flex items-center gap-1.5 text-xs", tone)}>
                <Icon className="size-3.5 shrink-0" aria-hidden />
                {label}
                {document.file_removal_at && ", file removed"}
                {open > 0 && (
                  <span className="font-medium text-destructive">
                    , {open} {open === 1 ? "problem" : "problems"}
                  </span>
                )}
              </span>
            </Link>
          );
        })}
        {missing.map((type) => (
          <a
            key={type}
            href="#upload"
            className="focus-ring flex min-h-14 max-w-72 shrink-0 flex-col justify-center gap-0.5 rounded-[10px] border border-dashed border-border-strong px-4 py-2 hover:bg-muted"
          >
            <span className="truncate font-medium text-muted-foreground">{DOCUMENT_LABELS[type]}</span>
            <span className="flex items-center gap-1.5 text-xs text-destructive">
              <FileX className="size-3.5 shrink-0" aria-hidden />
              Missing
            </span>
          </a>
        ))}
      </nav>

      <div className="space-y-5">
        {selected ? (
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
            <div className="min-w-0 xl:sticky xl:top-20">
              <Section id="preview" title={selected.document_types.label} note={selected.original_name}>
                {selected.file_removal_at ? (
                  <EmptyState icon={FileX} title={selected.file_deleted_at ? "File removed" : "File removal not finished"}>
                    {`${selected.remover?.full_name ?? "An owner"} on ${formatDate(selected.file_removal_at)}: ${selected.file_removal_reason}`}
                  </EmptyState>
                ) : (
                  <DocumentPreview key={selected.id} url={url} mimeType={selected.mime_type} label={selected.document_types.label} />
                )}
                {canRemove && (
                  <div className="border-t px-4 py-2.5">
                    <RemoveFile
                      documentId={selected.id}
                      unfinished={selected.file_removal_at !== null}
                      closesReview={selected.status === "pending_review"}
                    />
                  </div>
                )}
              </Section>
            </div>
            <DocumentReview
              key={selected.id}
              document={selected}
              findings={findings.filter((finding) => finding.document_id === selected.id)}
              comparison={comparisonFor(selected, data)}
              history={history}
              canReopen={isLive && member.role !== "office_admin" && !selected.file_removal_at}
              isOwner={isOwner}
            />
          </div>
        ) : (
          <Section id="none" title="Documents">
            <EmptyState title="No documents yet">{isLive ? "Upload the first one below." : "This application is closed."}</EmptyState>
          </Section>
        )}
        {isLive && (
          <Section id="upload" title="Add or replace a document" note="A new bill, identity proof or bank proof replaces the current one">
            <div className="p-5">
              <DocumentUpload
                applicationId={applicationId}
                verifiedTypes={EXTRACTABLE_TYPES.filter((type) =>
                  documents.some((document) => document.document_type === type && document.status === "verified"),
                )}
                canReplaceVerified={member.role !== "office_admin"}
                canSuggestType={Boolean(process.env.GEMINI_API_KEY)}
                // Missing documents first, because they are the likely next upload.
                documentTypes={[...types].sort(
                  (a, b) => Number(missing.some((type) => type === b.code)) - Number(missing.some((type) => type === a.code)),
                )}
              />
              <p className="mt-4 text-xs text-muted-foreground">
                The document types and checks are this workspace&apos;s own settings, not an official list. Use synthetic
                documents only.
              </p>
            </div>
          </Section>
        )}
      </div>
    </>
  );
}
