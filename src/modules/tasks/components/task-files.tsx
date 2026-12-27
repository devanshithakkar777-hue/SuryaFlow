import { ExternalLink, FileText, ImageIcon } from "lucide-react";
import Image from "next/image";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { TaskDetail } from "../queries";

const STATES: Record<string, string> = { rejected: "Rejected by office", superseded: "Replaced", verified: "Checked" };
const isPhoto = (name: string) => /\.(jpe?g|png|webp)$/i.test(name);

type Props = {
  files: TaskDetail["files"];
  nameOf: (id: string) => string;
  /** Shows the photos themselves. Left out on a phone, where each one costs mobile data. */
  previews?: boolean;
};

/** Files attached to a task. Each opens through a link that is checked first and soon expires. */
export function TaskFiles({ files, nameOf, previews = false }: Props) {
  if (files.length === 0) return <p className="text-muted-foreground">No photos or files yet.</p>;
  return (
    <ul className={previews ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "divide-y rounded-lg border"}>
      {files.map((file) => {
        const href = `/api/tasks/files/${file.id}`;
        const photo = isPhoto(file.original_name);
        const Icon = photo ? ImageIcon : FileText;
        return (
          <li key={file.id} className="min-w-0">
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className={cn(
                "focus-ring group transition-colors hover:bg-muted",
                previews ? "block h-full overflow-clip rounded-lg border" : "flex min-h-14 items-center gap-3 px-3 py-2.5",
              )}
            >
              {previews ? (
                <span className="relative flex h-36 items-center justify-center border-b bg-muted text-muted-foreground">
                  {photo ? (
                    // Not resized by the server, because the address is private and expires.
                    <Image src={href} alt="" fill unoptimized className="object-cover" />
                  ) : (
                    <Icon className="size-8" aria-hidden />
                  )}
                </span>
              ) : (
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
                  <Icon className="size-4" aria-hidden />
                </span>
              )}
              <span className={cn("min-w-0 flex-1", previews && "block p-3")}>
                <span className="block font-medium text-primary underline-offset-4 group-hover:underline">
                  {file.document_types.label}
                </span>
                <span className="block text-xs break-words text-muted-foreground">
                  {file.original_name}, {nameOf(file.uploaded_by)}, {formatDateTime(file.uploaded_at)}
                </span>
                {STATES[file.status] && (
                  <span
                    className={cn(
                      "block text-xs break-words",
                      file.status === "rejected" ? "text-destructive" : "text-muted-foreground",
                    )}
                  >
                    {STATES[file.status]}
                    {file.rejection_reason && `: ${file.rejection_reason}`}
                  </span>
                )}
              </span>
              {!previews && <ExternalLink className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
