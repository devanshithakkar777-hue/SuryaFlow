"use client";

import { BadgeCheck } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { reviewDocument, type ReviewResult } from "../actions";

/** The last step: a person verifies or rejects the whole document. */
export function DocumentDecision({ documentId, waitingFor }: { documentId: string; waitingFor: string | null }) {
  const id = useId();
  const [pending, start] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [failure, setFailure] = useState<ReviewResult>(null);
  const decide = (input: object) => start(async () => setFailure(await reviewDocument({ documentId, ...input })));

  return (
    <div className="space-y-2.5 px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={pending || waitingFor !== null} onClick={() => decide({ decision: "verified" })}>
          <BadgeCheck aria-hidden />
          Mark as verified
        </Button>
        <Button variant="outline" disabled={pending} onClick={() => setRejecting(!rejecting)} aria-expanded={rejecting}>
          Reject document
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        {waitingFor ?? "Verified means you checked it for your own file. It is not an official approval."}
      </p>
      {rejecting && (
        <form
          className="space-y-1.5 rounded-lg bg-muted p-4"
          onSubmit={(event) => {
            event.preventDefault();
            decide({ decision: "rejected", reason });
          }}
        >
          <Label htmlFor={id}>What should the customer send instead?</Label>
          <div className="flex gap-2">
            <Input id={id} value={reason} onChange={(event) => setReason(event.target.value)} />
            <Button type="submit" variant="outline" disabled={pending || reason.trim().length < 3}>
              Reject
            </Button>
          </div>
        </form>
      )}
      {failure && (
        <p role="alert" className="text-destructive">
          {failure.error}
        </p>
      )}
    </div>
  );
}
