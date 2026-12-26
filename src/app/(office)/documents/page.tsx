import { FileCheck } from "lucide-react";
import type { Metadata } from "next";
import { DataCell, DataRow, DataTable, RowArrow, RowLink } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatReference } from "@/lib/format";
import { listDocumentsToReview } from "@/modules/document-intelligence/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Documents" };

const READING = {
  succeeded: { label: "Read, ready to review", variant: "success" },
  running: { label: "Reading now", variant: "neutral" },
  failed: { label: "Reading failed", variant: "danger" },
  not_started: { label: "Not read yet", variant: "neutral" },
  not_needed: { label: "Needs a look", variant: "neutral" },
} as const;

export default async function DocumentsPage() {
  await requireMember(OFFICE_ROLES);
  const documents = await listDocumentsToReview();
  return (
    <>
      <PageHeader title="Documents" description="Waiting for a person to verify or reject, oldest first" />
      <Section id="queue" title="To review" note={`${documents.length} ${documents.length === 1 ? "document" : "documents"}`}>
        {documents.length === 0 ? (
          <EmptyState icon={FileCheck} title="Nothing to review">Newly uploaded documents appear here.</EmptyState>
        ) : (
          <DataTable columns={["Customer", "Document", "Uploaded", "AI reading", "Problems"]}>
            {documents.map((document) => (
              <DataRow key={document.id}>
                <DataCell>
                  <RowLink href={`/applications/${document.applicationId}/documents?document=${document.id}`}>
                    {document.customer}
                  </RowLink>
                  <span className="block font-mono text-xs text-muted-foreground">{formatReference(document.reference)}</span>
                </DataCell>
                <DataCell>{document.label}</DataCell>
                <DataCell className="text-muted-foreground">
                  <span className="md:hidden">Uploaded </span>
                  {formatDate(document.uploadedAt)}
                </DataCell>
                <DataCell>
                  <Badge variant={READING[document.reading].variant}>{READING[document.reading].label}</Badge>
                </DataCell>
                <DataCell>
                  {document.problems === 0 ? (
                    <span className="text-muted-foreground">
                      {document.reading === "succeeded" ? "No problems found" : "Not checked"}
                    </span>
                  ) : (
                    <Badge variant={document.blockers > 0 ? "danger" : "warning"}>
                      {document.blockers > 0 ? `${document.blockers} serious` : `${document.problems} to check`}
                    </Badge>
                  )}
                </DataCell>
                <RowArrow />
              </DataRow>
            ))}
          </DataTable>
        )}
      </Section>
    </>
  );
}
