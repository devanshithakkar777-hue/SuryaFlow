import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatReference } from "@/lib/format";
import { listDocumentsToReview } from "@/modules/document-intelligence/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Documents" };

const READING = {
  succeeded: "Read, ready to review",
  running: "Reading now",
  failed: "Reading failed",
  not_started: "Not read yet",
  not_needed: "Needs a look",
} as const;

export default async function DocumentsPage() {
  await requireMember(OFFICE_ROLES);
  const documents = await listDocumentsToReview();
  return (
    <>
      <PageHeader title="Documents" description="Waiting for a person to verify or reject, oldest first" />
      <Section id="queue" title="To review" note={`${documents.length} ${documents.length === 1 ? "document" : "documents"}`}>
        {documents.length === 0 ? (
          <EmptyState title="Nothing to review">Newly uploaded documents appear here.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Document</TableHead>
                <TableHead>Uploaded</TableHead>
                <TableHead>AI reading</TableHead>
                <TableHead>Problems</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {documents.map((document) => (
                <TableRow key={document.id}>
                  <TableCell>
                    <Link
                      href={`/applications/${document.applicationId}/documents?document=${document.id}`}
                      className="font-medium text-primary underline-offset-2 hover:underline"
                    >
                      {document.customer}
                    </Link>
                    <span className="block text-xs text-muted-foreground">{formatReference(document.reference)}</span>
                  </TableCell>
                  <TableCell>{document.label}</TableCell>
                  <TableCell>{formatDate(document.uploadedAt)}</TableCell>
                  <TableCell>{READING[document.reading]}</TableCell>
                  <TableCell>
                    {document.problems === 0 ? (
                      document.reading === "succeeded" ? "None found" : "Not checked"
                    ) : (
                      <Badge variant={document.blockers > 0 ? "danger" : "warning"}>
                        {document.blockers > 0 ? `${document.blockers} serious` : `${document.problems} to check`}
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>
    </>
  );
}
