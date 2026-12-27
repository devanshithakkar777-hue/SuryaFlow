"use client";

import { CircleCheck } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { reviewFinding, type ReviewResult } from "../actions";
import type { Severity } from "../checks";
import { suggestedAction } from "../comparison";

export type ReviewableFinding = {
  id: string;
  severity: Severity;
  code: string;
  message: string;
  status: "open" | "confirmed" | "dismissed";
  resolution_note: string | null;
};

const SEVERITY = {
  blocker: { label: "Serious", variant: "danger" },
  warning: { label: "Check", variant: "warning" },
  info: { label: "Note", variant: "neutral" },
} as const;

function FindingRow({ finding }: { finding: ReviewableFinding }) {
  const id = useId();
  const [pending, start] = useTransition();
  const [dismissing, setDismissing] = useState(false);
  const [note, setNote] = useState("");
  const [failure, setFailure] = useState<ReviewResult>(null);
  const severity = SEVERITY[finding.severity];

  const decide = (decision: "confirmed" | "dismissed") =>
    start(async () => {
      const result = await reviewFinding({
        findingId: finding.id,
        decision,
        ...(decision === "dismissed" && { note }),
      });
      setFailure(result);
      if (!result) setDismissing(false);
    });

  return (
    <li className="space-y-3 px-5 py-4">
      <div className="flex items-start gap-3">
        <Badge variant={finding.status === "dismissed" ? "neutral" : severity.variant}>{severity.label}</Badge>
        <div className="space-y-1">
          <p>{finding.message}</p>
          {finding.status !== "dismissed" && suggestedAction(finding.code) && (
            <p className="text-xs text-muted-foreground">Suggested: {suggestedAction(finding.code)}</p>
          )}
        </div>
      </div>
      {finding.status !== "open" && (
        <p className="text-xs text-muted-foreground">
          {finding.status === "confirmed" ? "Confirmed as a problem." : `Dismissed: ${finding.resolution_note}`}
        </p>
      )}
      {dismissing ? (
        <form
          className="space-y-1.5 rounded-lg bg-muted p-4"
          onSubmit={(event) => {
            event.preventDefault();
            decide("dismissed");
          }}
        >
          <Label htmlFor={id}>Why is this not a problem?</Label>
          <div className="flex flex-wrap gap-2">
            <Input id={id} value={note} onChange={(event) => setNote(event.target.value)} className="min-w-48 flex-1" />
            <Button type="submit" variant="outline" disabled={pending || note.trim().length < 3}>
              Dismiss
            </Button>
            <Button type="button" variant="ghost" onClick={() => setDismissing(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex gap-2">
          {finding.status !== "confirmed" && (
            <Button variant="outline" size="sm" disabled={pending} onClick={() => decide("confirmed")}>
              Confirm problem
            </Button>
          )}
          {finding.status !== "dismissed" && (
            <Button variant="ghost" size="sm" disabled={pending} onClick={() => setDismissing(true)}>
              Not a problem
            </Button>
          )}
        </div>
      )}
      {failure && (
        <p role="alert" className="text-xs text-destructive">
          {failure.error}
        </p>
      )}
    </li>
  );
}

export function FindingReview({ findings }: { findings: ReviewableFinding[] }) {
  if (findings.length === 0)
    return (
      <p className="flex items-center gap-2.5 px-5 py-4 text-success">
        <CircleCheck className="size-4 shrink-0" aria-hidden />
        No problems found by the checks.
      </p>
    );
  return (
    <ul className="divide-y">
      {findings.map((finding) => (
        <FindingRow key={finding.id} finding={finding} />
      ))}
    </ul>
  );
}
