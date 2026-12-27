"use client";

import { Trash2 } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/toast";
import { removeDocumentFile, type ReviewResult } from "../actions";

/** Lets an owner delete a stored file. The record stays, with the reason. */
export function RemoveFile({
  documentId,
  unfinished = false,
  closesReview = false,
}: {
  documentId: string;
  /** The removal is recorded, but the storage has not deleted the file yet. */
  unfinished?: boolean;
  /** The document still waits for a decision, which the removal takes. */
  closesReview?: boolean;
}) {
  const id = useId();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [failure, setFailure] = useState<ReviewResult>(null);
  const remove = () =>
    start(async () => {
      const result = await removeDocumentFile({ documentId, reason });
      setFailure(result);
      if (!result) toast("File removed");
    });
  const problem = failure && (
    <p role="alert" className="text-destructive">
      {failure.error}
    </p>
  );

  if (unfinished) {
    return (
      <div className="space-y-2">
        <Button variant="outline" size="sm" disabled={pending} onClick={remove}>
          {pending ? "Removing…" : "Finish removing"}
        </Button>
        {problem}
      </div>
    );
  }
  if (!open) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <Trash2 aria-hidden />
        Remove file
      </Button>
    );
  }
  const ready = reason.trim().length >= 3;
  return (
    <form className="w-full space-y-1.5" onSubmit={(event) => event.preventDefault()}>
      <Label htmlFor={id}>Why remove this file?</Label>
      <div className="flex flex-wrap gap-2">
        <Input
          id={id}
          value={reason}
          maxLength={500}
          placeholder="For example: uploaded for the wrong customer"
          onChange={(event) => setReason(event.target.value)}
          className="min-w-48 flex-1"
        />
        <ConfirmDialog
          trigger={
            <Button type="button" variant="destructive" disabled={pending || !ready}>
              {pending ? "Removing…" : "Remove file"}
            </Button>
          }
          title="Delete this file for good?"
          confirmLabel="Delete file"
          destructive
          onConfirm={remove}
        >
          Nobody can open the file again, and it cannot be brought back. The record, the values and the history stay, with
          your reason.{closesReview && " The document is marked as rejected."}
        </ConfirmDialog>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
      {problem}
    </form>
  );
}
