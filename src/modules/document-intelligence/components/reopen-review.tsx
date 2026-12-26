"use client";

import { Undo2 } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { reopenDocument, type ReviewResult } from "../actions";

/** Puts a wrongly verified document back in review, with the reason. */
export function ReopenReview({ documentId }: { documentId: string }) {
  const id = useId();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [failure, setFailure] = useState<ReviewResult>(null);

  if (!open) {
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Undo2 aria-hidden />
        Reopen review
      </Button>
    );
  }
  return (
    <form
      className="space-y-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => setFailure(await reopenDocument({ documentId, reason })));
      }}
    >
      <Label htmlFor={id}>Why was the verification wrong?</Label>
      <div className="flex flex-wrap gap-2">
        <Input
          id={id}
          value={reason}
          maxLength={500}
          onChange={(event) => setReason(event.target.value)}
          aria-describedby={`${id}-hint`}
          className="min-w-48 flex-1"
        />
        <Button type="submit" disabled={pending || reason.trim().length < 3}>
          {pending ? "Reopening…" : "Reopen review"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        Kept in the history with the first decision. Until it is verified again, the document does not count for the next
        stage. Stages already recorded stay.
      </p>
      {failure && (
        <p role="alert" className="text-destructive">
          {failure.error}
        </p>
      )}
    </form>
  );
}
