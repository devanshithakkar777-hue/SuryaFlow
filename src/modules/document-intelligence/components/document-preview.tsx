"use client";
/* eslint-disable @next/next/no-img-element -- signed links expire, so they must not be cached or resized */

import { ExternalLink, ZoomIn, ZoomOut } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

const ZOOM_LEVELS = [100, 150, 200, 300] as const;

/** The original file. A PDF gets the browser's own page and zoom controls; an image gets ours. */
export function DocumentPreview({ url, mimeType, label }: { url: string | null; mimeType: string; label: string }) {
  const [level, setLevel] = useState(0);
  // Every save brings a new signed link. Showing the first one keeps the file from loading again,
  // which would lose the reader's place and could take the keyboard from the value being typed.
  const [shown] = useState(url);
  if (!url) {
    return <p className="p-10 text-center text-muted-foreground">The file for this document is not available.</p>;
  }
  const zoom = ZOOM_LEVELS[level];
  return (
    <div className="space-y-3 bg-muted/60 p-4">
      {mimeType === "application/pdf" ? (
        <iframe src={`${shown ?? url}#navpanes=0`} title={label} className="h-[70vh] w-full rounded-lg border bg-card" />
      ) : (
        <div className="max-h-[70vh] overflow-auto rounded-lg border bg-card" tabIndex={0} role="group" aria-label={`${label}, scroll to move`}>
          <img
            src={shown ?? url}
            alt={label}
            className={zoom === 100 ? "mx-auto max-h-[70vh] object-contain" : "max-w-none"}
            style={zoom === 100 ? undefined : { width: `${zoom}%` }}
          />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a href={url} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1.5 text-xs max-md:min-h-11">
          <ExternalLink className="size-3.5" aria-hidden />
          Open original in a new tab
        </a>
        {mimeType !== "application/pdf" && (
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" aria-label="Zoom out" disabled={level === 0} onClick={() => setLevel(level - 1)}>
              <ZoomOut aria-hidden />
            </Button>
            <span className="w-10 text-center text-xs tabular-nums" aria-live="polite">
              {zoom}%
            </span>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Zoom in"
              disabled={level === ZOOM_LEVELS.length - 1}
              onClick={() => setLevel(level + 1)}
            >
              <ZoomIn aria-hidden />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
