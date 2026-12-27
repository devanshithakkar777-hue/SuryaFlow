import { formatDateTime } from "@/lib/format";
import type { TaskDetail } from "../queries";

const STATES: Record<string, string> = { rejected: "Rejected by office", superseded: "Replaced", verified: "Checked" };

/** Files attached to a task. Each opens through a link that is checked first and soon expires. */
export function TaskFiles({ files, nameOf }: { files: TaskDetail["files"]; nameOf: (id: string) => string }) {
  if (files.length === 0) return <p className="text-muted-foreground">No photos or files yet.</p>;
  return (
    <ul className="divide-y rounded-lg border">
      {files.map((file) => (
        <li key={file.id}>
          <a
            href={`/api/tasks/files/${file.id}`}
            target="_blank"
            rel="noreferrer"
            className="focus-ring block min-h-11 px-3 py-2.5 hover:bg-muted"
          >
            <span className="font-medium text-primary underline-offset-4 hover:underline">{file.document_types.label}</span>
            <span className="block text-xs break-words text-muted-foreground">
              {file.original_name}, {nameOf(file.uploaded_by)}, {formatDateTime(file.uploaded_at)}
            </span>
            {STATES[file.status] && (
              <span className={`block text-xs ${file.status === "rejected" ? "text-destructive" : "text-muted-foreground"}`}>
                {STATES[file.status]}
                {file.rejection_reason && `: ${file.rejection_reason}`}
              </span>
            )}
          </a>
        </li>
      ))}
    </ul>
  );
}
