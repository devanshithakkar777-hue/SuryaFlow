import Link from "next/link";
import { Disclosure } from "@/components/disclosure";
import { Section } from "@/components/section";
import { formatDate, formatDateTime } from "@/lib/format";
import { CLOSURE_EVIDENCE_TYPES, STATUS_LABELS } from "../labels";
import type { ApplicationDetail } from "../queries";
import { isUnfinished } from "@/modules/tasks/labels";
import { StatusBadge } from "./status-badge";
import { StatusForm } from "./status-form";

type Props = { application: ApplicationDetail; canRecordOfficial: boolean; nameById: Map<string, string> };

/** The status of the case, how it got there, and the form to change it. */
export function StatusSection({ application, canRecordOfficial, nameById }: Props) {
  const { documents, statusHistory } = application;
  const evidence = documents
    .filter((document) => CLOSURE_EVIDENCE_TYPES.includes(document.document_type) && document.status !== "rejected")
    .map((document) => ({
      value: document.id,
      label: `${document.document_types.label}, ${document.original_name}, ${formatDate(document.uploaded_at)}`,
    }));
  return (
    <Section foldOnPhone id="status" title="Application status" action={<StatusBadge status={application.status} />}>
      {statusHistory.length === 0 ? (
        <p className="px-5 py-4 text-muted-foreground">Open since {formatDate(application.created_at)}. No changes yet.</p>
      ) : (
        <ol className="divide-y">
          {statusHistory.map((change) => (
            <li key={change.id} className="px-5 py-3">
              <p>
                {STATUS_LABELS[change.from_status]} to <span className="font-medium">{STATUS_LABELS[change.to_status]}</span>
              </p>
              {change.reason && <p className="break-words">{change.reason}</p>}
              <p className="text-xs text-muted-foreground">
                {nameById.get(change.actor_id ?? "") ?? "Former member"}, {formatDateTime(change.at)}
              </p>
              {change.to_status === "closed_by_authority" && (
                <p className="text-xs text-muted-foreground">
                  Evidence:{" "}
                  {change.evidence_document_id ? (
                    <Link
                      href={`/applications/${application.id}/documents?document=${change.evidence_document_id}`}
                      className="link"
                    >
                      {documents.find((document) => document.id === change.evidence_document_id)?.original_name ??
                        "open the file"}
                    </Link>
                  ) : (
                    "none attached. It was closed before evidence was required."
                  )}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
      <div className="border-t">
        <Disclosure label="Change status">
          <StatusForm
            applicationId={application.id}
            status={application.status}
            canRecordOfficial={canRecordOfficial}
            evidence={evidence}
            unfinishedTasks={application.tasks.filter((task) => isUnfinished(task.status)).length}
          />
        </Disclosure>
      </div>
    </Section>
  );
}
