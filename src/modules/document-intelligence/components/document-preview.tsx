/* eslint-disable @next/next/no-img-element -- signed links expire, so they must not be cached or resized */

import { ExternalLink } from "lucide-react";

export function DocumentPreview({ url, mimeType, label }: { url: string | null; mimeType: string; label: string }) {
  if (!url) {
    return <p className="p-10 text-center text-muted-foreground">The file for this document is not available.</p>;
  }
  return (
    <div className="space-y-3 bg-muted/60 p-4">
      {mimeType === "application/pdf" ? (
        <iframe src={`${url}#navpanes=0`} title={label} className="h-[70vh] w-full rounded-lg border bg-card" />
      ) : (
        <img src={url} alt={label} className="max-h-[70vh] w-full rounded-lg border bg-card object-contain" />
      )}
      <a href={url} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1.5 text-xs">
        <ExternalLink className="size-3.5" aria-hidden />
        Open in a new tab
      </a>
    </div>
  );
}
