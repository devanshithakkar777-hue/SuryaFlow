"use client";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SelectField } from "@/components/select-field";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { escalateApplication } from "../actions";

type Props = { applicationId: string; owners: { value: string; label: string }[]; today: string };

export function EscalationForm({ applicationId, owners, today }: Props) {
  const [state, action, pending] = useFormAction(escalateApplication, idleForm);
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="applicationId" value={applicationId} />
      <SelectField
        id="escalate-owner"
        name="ownerId"
        label="Owner"
        placeholder="Choose"
        defaultValue={state.values?.ownerId ?? (owners.length === 1 ? owners[0].value : "")}
        options={owners}
        errors={state.fieldErrors?.ownerId}
      />
      <TextareaField
        id="escalate-reason"
        name="reason"
        label="What the owner should decide or do"
        defaultValue={state.values?.reason ?? ""}
        errors={state.fieldErrors?.reason}
      />
      <FormField
        id="escalate-due"
        name="dueOn"
        label="Needed by (optional)"
        type="date"
        min={today}
        defaultValue={state.values?.dueOn ?? ""}
        errors={state.fieldErrors?.dueOn}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Escalating…" : "Escalate"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
