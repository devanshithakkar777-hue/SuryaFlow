import { FileSearch } from "lucide-react";
import Link from "next/link";
import { Disclosure } from "@/components/disclosure";
import { PhoneFold } from "@/components/phone-fold";
import { Section } from "@/components/section";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";
import { PHONE_EXTRA } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { DocumentUpload } from "@/modules/document-intelligence/components/document-upload";
import { EXTRACTABLE_TYPES } from "@/modules/document-intelligence/extraction-contract";
import { DOCUMENT_STATUS_LABELS } from "../labels";
import { hasConflict, type ChecklistItem } from "../progress";
import type { ApplicationDetail } from "../queries";

const TONES = { verified: "success", pending_review: "warning", rejected: "danger", conflict: "danger" } as const;
const STATE_LABELS = { ...DOCUMENT_STATUS_LABELS, conflict: "Verified, but has a problem" };

type Props = {
  applicationId: string;
  documents: ApplicationDetail["documents"];
  checklist: ChecklistItem[];
  documentTypes: { code: string; label: string }[];
  canUpload: boolean;
  /** Whether this member may replace a verified copy. */
  canReplaceVerified: boolean;
};

export function DocumentSection({ applicationId, documents, checklist, documentTypes, canUpload, canReplaceVerified }: Props) {
  const required = new Set(checklist.map((item) => item.type));
  // What is needed next comes first, because it is the likely next upload.
  const wanted = new Set(
    checklist.filter((item) => item.neededNow && item.state !== "verified").map((item) => item.type),
  );
  const types = [...documentTypes].sort((a, b) => Number(wanted.has(b.code)) - Number(wanted.has(a.code)));
  const waiting = documents.filter((document) => document.status === "pending_review").length;
  const others = documents.filter((document) => !required.has(document.document_type));
  const isLater = (item: ChecklistItem) => item.state === "missing" && !item.neededNow;
  const later = checklist.filter(isLater).length;
  const list = (
    <ul className="divide-y">
      {checklist.map((item) => {
        const files = documents.filter((document) => document.document_type === item.type);
        return (
          <li
            key={item.type}
            className={cn("grid gap-x-4 gap-y-1 px-5 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto]", isLater(item) && PHONE_EXTRA)}
          >
            <div className="min-w-0">
              <p className="font-medium">{item.label}</p>
              <p className="text-xs text-muted-foreground">
                Before “{item.neededFor}”, {item.isOfficial ? "scheme requirement" : "our own check"}
              </p>
              <FileLines applicationId={applicationId} files={files} />
            </div>
            <div>
              {item.state === "missing" ? (
                <Badge variant={item.neededNow ? "danger" : "neutral"}>
                  {item.neededNow ? "Missing" : "Not needed yet"}
                </Badge>
              ) : (
                <Badge variant={TONES[item.state]}>{STATE_LABELS[item.state]}</Badge>
              )}
            </div>
          </li>
        );
        })}
        {others.map((document) => (
          <li key={document.id} className="grid gap-x-4 px-5 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <p className="font-medium">{document.document_types.label}</p>
              <FileLines applicationId={applicationId} files={[document]} />
            </div>
            <div>
              {hasConflict(document) ? (
                <Badge variant={TONES.conflict}>{STATE_LABELS.conflict}</Badge>
              ) : (
                <Badge variant={document.status === "verified" ? "success" : "neutral"}>
                  {DOCUMENT_STATUS_LABELS[document.status]}
                </Badge>
              )}
            </div>
          </li>
        ))}
      </ul>
  );
  return (
    <Section id="documents" title="Documents" note="Each must be verified before its stage">
      {later > 0 ? <PhoneFold label={`Show ${later} needed later`}>{list}</PhoneFold> : list}
      <div className="divide-y border-t">
        {documents.length > 0 && (
          <Link
            href={`/applications/${applicationId}/documents`}
            className="flex min-h-11 items-center gap-2 px-5 font-medium text-primary transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            <FileSearch className="size-4 text-muted-foreground" aria-hidden />
            {waiting > 0 ? `Review documents (${waiting} waiting)` : "Open documents"}
          </Link>
        )}
        {canUpload && (
          <Disclosure label="Upload a document">
            <DocumentUpload
              applicationId={applicationId}
              documentTypes={types}
              verifiedTypes={EXTRACTABLE_TYPES.filter((type) =>
                documents.some((document) => document.document_type === type && document.status === "verified"),
              )}
              canReplaceVerified={canReplaceVerified}
            />
          </Disclosure>
        )}
      </div>
    </Section>
  );
}

function FileLines({ applicationId, files }: { applicationId: string; files: ApplicationDetail["documents"] }) {
  return files.map((file) => (
    <p key={file.id} className="truncate text-xs text-muted-foreground">
      <Link
        href={`/applications/${applicationId}/documents?document=${file.id}`}
        className="underline decoration-border-strong underline-offset-2 hover:text-foreground"
      >
        {file.original_name}
      </Link>
      , {formatDate(file.uploaded_at)}
      {file.status === "rejected" && `, rejected: ${file.rejection_reason}`}
    </p>
  ));
}
