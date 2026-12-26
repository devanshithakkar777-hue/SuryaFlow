/* eslint-disable @next/next/no-img-element -- signed links expire, so they must not be cached or resized */

export function DocumentPreview({ url, mimeType, label }: { url: string | null; mimeType: string; label: string }) {
  if (!url) {
    return <p className="p-6 text-center text-muted-foreground">The file for this document is not available.</p>;
  }
  return (
    <div className="space-y-2 p-3">
      {mimeType === "application/pdf" ? (
        <iframe src={url} title={label} className="h-[70vh] w-full rounded-sm border" />
      ) : (
        <img src={url} alt={label} className="max-h-[70vh] w-full rounded-sm border object-contain" />
      )}
      <a href={url} target="_blank" rel="noreferrer" className="text-xs text-primary underline underline-offset-2">
        Open in a new tab
      </a>
    </div>
  );
}
