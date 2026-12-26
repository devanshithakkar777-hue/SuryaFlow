"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/form-message";
import { SelectField } from "@/components/select-field";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { changeStatus } from "../actions";
import { STATUS_LABELS, toOptions, type ApplicationStatus } from "../labels";

export function StatusForm({ applicationId, status }: { applicationId: string; status: ApplicationStatus }) {
  const [state, action, pending] = useActionState(changeStatus, idleForm);
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="applicationId" value={applicationId} />
      <SelectField
        name="status"
        label="New status"
        placeholder="Choose"
        options={toOptions(STATUS_LABELS).filter((option) => option.value !== status)}
        defaultValue={state.values?.status}
        errors={state.fieldErrors?.status}
      />
      <TextareaField
        name="reason"
        label="Reason"
        hint="Kept in the history."
        defaultValue={state.values?.reason}
        errors={state.fieldErrors?.reason}
      />
      <FormMessage state={state} />
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Saving…" : "Change status"}
      </Button>
    </form>
  );
}
