"use client";

import { ScanText } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { startManualEntry } from "../actions";
import { postForResult } from "./post";

/** Reads the document with AI, or opens empty values for typing. */
export function ReadingActions({ documentId, again, manual }: { documentId: string; again: boolean; manual: boolean }) {
  const router = useRouter();
  const [reading, setReading] = useState(false);
  const [pending, start] = useTransition();
  const [failure, setFailure] = useState<string | null>(null);

  async function read() {
    setReading(true);
    setFailure(null);
    const result = await postForResult(`/api/documents/${documentId}/extract`);
    if (!result.ok) setFailure(result.error);
    setReading(false);
    router.refresh();
  }

  return (
    <div className="space-y-2 px-5 py-4">
      <div className="flex flex-wrap gap-2">
        <Button variant={again ? "outline" : "default"} size="sm" disabled={reading || pending} onClick={read}>
          <ScanText aria-hidden />
          {reading ? "Reading, up to a minute…" : again ? "Read again with AI" : "Read with AI"}
        </Button>
        {manual && (
          <Button
            variant="outline"
            size="sm"
            disabled={reading || pending}
            onClick={() => start(async () => setFailure((await startManualEntry(documentId))?.error ?? null))}
          >
            Type the values by hand
          </Button>
        )}
      </div>
      {again && <p className="text-xs text-muted-foreground">Reading again starts a new review. The earlier one stays in the history.</p>}
      {failure && (
        <p role="alert" className="text-destructive">
          {failure}
        </p>
      )}
    </div>
  );
}
