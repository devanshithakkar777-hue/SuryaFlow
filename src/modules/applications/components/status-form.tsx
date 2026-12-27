"use client";

import { useState } from "react";
import { FormMessage } from "@/components/form-message";
import { SelectField } from "@/components/select-field";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { changeStatus } from "../actions";
import { isLiveStatus, nextStatusesOf, STATUS_LABELS, type ApplicationStatus } from "../labels";

type Props = {
  applicationId: string;
  status: ApplicationStatus;
  /** Whether this member may record or reverse a decision of the authority. */
  canRecordOfficial: boolean;
  /** Documents of this application that can prove a closure by the authority. */
  evidence: { value: string; label: string }[];
  unfinishedTasks: number;
};

export function StatusForm({ applicationId, status, canRecordOfficial, evidence, unfinishedTasks }: Props) {
  const [state, action, pending] = useFormAction(changeStatus, idleForm);
  const [chosen, setChosen] = useState<ApplicationStatus | "">("");

  if (status === "closed_by_authority" && !canRecordOfficial) {
    return (
      <p className="text-muted-foreground">An owner or application coordinator can reverse a closure by the authority.</p>
    );
  }
  const options = nextStatusesOf(status)
    .filter((value) => canRecordOfficial || value !== "closed_by_authority")
    .map((value) => ({ value, label: STATUS_LABELS[value] }));
  // After a change the page shows the new status, which is no longer a choice here.
  const next = chosen === status ? "" : chosen;
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="applicationId" value={applicationId} />
      <input type="hidden" name="expectedStatus" value={status} />
      <SelectField
        key={status}
        id="new-status"
        name="status"
        label="New status"
        placeholder="Choose"
        options={options}
        defaultValue={state.status === "error" ? state.values?.status : undefined}
        onChange={(event) => setChosen(event.target.value as ApplicationStatus | "")}
        errors={state.fieldErrors?.status}
      />
      {next === "closed_by_authority" && (
        <SelectField
          name="evidenceDocumentId"
          label="Evidence"
          placeholder={evidence.length > 0 ? "Choose" : "None uploaded yet"}
          hint="A portal screenshot, receipt or DISCOM letter. Upload it under Documents first."
          options={evidence}
          defaultValue={state.values?.evidenceDocumentId}
          errors={state.fieldErrors?.evidenceDocumentId}
        />
      )}
      <TextareaField
        name="reason"
        label="Reason"
        hint="Kept in the history."
        defaultValue={state.status === "error" ? state.values?.reason : undefined}
        errors={state.fieldErrors?.reason}
      />
      {next !== "" && !isLiveStatus(next) && unfinishedTasks > 0 && (
        <p className="rounded-lg bg-warning-surface px-3 py-2 text-warning">
          {unfinishedTasks === 1 ? "1 unfinished task" : `${unfinishedTasks} unfinished tasks`} will be cancelled.
          Reopening the application does not bring {unfinishedTasks === 1 ? "it" : "them"} back.
        </p>
      )}
      <FormMessage state={state} />
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Saving…" : "Change status"}
      </Button>
    </form>
  );
}
