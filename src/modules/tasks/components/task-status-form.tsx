"use client";

import { FormMessage } from "@/components/form-message";
import { SelectField } from "@/components/select-field";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { updateTaskStatus } from "../actions";
import { nextStatuses, TASK_STATUS_LABELS, type TaskStatus } from "../labels";

type Props = { taskId: string; status: TaskStatus; isOffice: boolean; version?: number };

export function TaskStatusForm({ taskId, status, isOffice, version }: Props) {
  const [state, action, pending] = useFormAction(updateTaskStatus, idleForm);
  const choices = nextStatuses(status, isOffice);
  if (choices.length === 0) return null;
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="taskId" value={taskId} />
      {version && <input type="hidden" name="version" value={version} />}
      <SelectField
        id={`${taskId}-status`}
        name="status"
        label="Update"
        options={choices.map((value) => ({ value, label: TASK_STATUS_LABELS[value] }))}
        defaultValue={state.values?.status ?? choices[0]}
        errors={state.fieldErrors?.status}
        className={isOffice ? undefined : "h-11"}
      />
      <TextareaField
        id={`${taskId}-note`}
        name="note"
        label="Note"
        hint={isOffice ? "Needed to block, cancel or reopen a task." : "What was done, or what is in the way."}
        defaultValue={state.values?.note}
        errors={state.fieldErrors?.note}
      />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending} className={isOffice ? undefined : "h-12 w-full text-base"}>
        {pending ? "Saving…" : "Save update"}
      </Button>
    </form>
  );
}
