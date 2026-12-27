"use client";

import { FormMessage } from "@/components/form-message";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { reviewTask } from "../actions";

type Props = {
  taskId: string;
  version: number;
  /** False on a closed application: sending work back would open its task again. */
  canReturn: boolean;
};

/** The office accepts finished field work or sends it back with a reason. */
export function ReviewForm({ taskId, version, canReturn }: Props) {
  const [state, action, pending] = useFormAction(reviewTask, idleForm);
  return (
    <form action={action} className="space-y-4 p-5" noValidate>
      <input type="hidden" name="taskId" value={taskId} />
      <input type="hidden" name="version" value={version} />
      <p className="text-muted-foreground">
        Look at the note, checklist and files below. Accepting closes this task only. It does not change the application&apos;s
        stage and is not an official approval.
      </p>
      {canReturn ? (
        <TextareaField
          id="review-reason"
          name="reason"
          label="What needs to be done again"
          hint="Only needed when you send the work back. The technician sees it."
          defaultValue={state.values?.reason}
          errors={state.fieldErrors?.reason}
        />
      ) : (
        <p className="text-muted-foreground">
          The application is closed. To send the work back, reopen the application first.
        </p>
      )}
      <FormMessage state={state} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="decision" value="accept" disabled={pending}>
          Accept work
        </Button>
        {canReturn && (
          <Button type="submit" name="decision" value="return" variant="outline" disabled={pending}>
            Send back
          </Button>
        )}
      </div>
    </form>
  );
}
