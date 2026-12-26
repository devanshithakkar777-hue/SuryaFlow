import { Section } from "@/components/section";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";
import { DOCUMENT_STATUS_LABELS } from "../labels";
import type { ChecklistItem } from "../progress";
import type { ApplicationDetail } from "../queries";

const TONES = { verified: "neutral", pending_review: "warning", rejected: "danger" } as const;

type Props = { documents: ApplicationDetail["documents"]; checklist: ChecklistItem[] };

export function DocumentSection({ documents, checklist }: Props) {
  const required = new Set(checklist.map((item) => item.type));
  const others = documents.filter((document) => !required.has(document.document_type));
  return (
    <Section id="documents" title="Documents" note="Each must be verified before its stage">
      <ul className="divide-y">
        {checklist.map((item) => {
          const files = documents.filter((document) => document.document_type === item.type);
          return (
            <li key={item.type} className="grid gap-x-4 gap-y-1 px-4 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0">
                <p className="font-medium">{item.label}</p>
                <p className="text-xs text-muted-foreground">
                  Before “{item.neededFor}”, {item.isOfficial ? "scheme requirement" : "our own check"}
                </p>
                <FileLines files={files} />
              </div>
              <div>
                {item.state === "missing" ? (
                  <Badge variant={item.neededNow ? "danger" : "neutral"}>
                    {item.neededNow ? "Missing" : "Not needed yet"}
                  </Badge>
                ) : (
                  <Badge variant={TONES[item.state]}>{DOCUMENT_STATUS_LABELS[item.state]}</Badge>
                )}
              </div>
            </li>
          );
        })}
        {others.map((document) => (
          <li key={document.id} className="grid gap-x-4 px-4 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <p className="font-medium">{document.document_types.label}</p>
              <FileLines files={[document]} />
            </div>
            <div>
              <Badge variant="neutral">{DOCUMENT_STATUS_LABELS[document.status]}</Badge>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function FileLines({ files }: { files: ApplicationDetail["documents"] }) {
  return files.map((file) => (
    <p key={file.id} className="truncate text-xs text-muted-foreground">
      {file.original_name}, {formatDate(file.uploaded_at)}
      {file.status === "rejected" && `, rejected: ${file.rejection_reason}`}
    </p>
  ));
}
