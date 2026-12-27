"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/form-message";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { reviewTask } from "../actions";

/** The office accepts finished field work or sends it back with a reason. */
export function ReviewForm({ taskId, version }: { taskId: string; version: number }) {
  const [state, action, pending] = useActionState(reviewTask, idleForm);
  return (
    <form action={action} className="space-y-4 p-5" noValidate>
      <input type="hidden" name="taskId" value={taskId} />
      <input type="hidden" name="version" value={version} />
      <p className="text-muted-foreground">
        Look at the note, checklist and files below. Accepting closes this task only. It does not change the application&apos;s
        stage and is not an official approval.
      </p>
      <TextareaField
        id="review-reason"
        name="reason"
        label="What needs to be done again"
        hint="Only needed when you send the work back. The technician sees it."
        defaultValue={state.values?.reason}
        errors={state.fieldErrors?.reason}
      />
      <FormMessage state={state} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="decision" value="accept" disabled={pending}>
          Accept work
        </Button>
        <Button type="submit" name="decision" value="return" variant="outline" disabled={pending}>
          Send back
        </Button>
      </div>
    </form>
  );
}
