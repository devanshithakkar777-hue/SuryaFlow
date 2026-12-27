"use client";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { acknowledgeCondition } from "../actions";

type Props = { applicationId: string; conditionKey: string; earliest: string; latest: string };

export function AcknowledgeForm({ applicationId, conditionKey, earliest, latest }: Props) {
  const [state, action, pending] = useFormAction(acknowledgeCondition, idleForm);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]" noValidate>
      <input type="hidden" name="applicationId" value={applicationId} />
      <input type="hidden" name="conditionKey" value={conditionKey} />
      <FormField
        name="note"
        label="Why this can wait"
        autoComplete="off"
        defaultValue={state.values?.note ?? ""}
        errors={state.fieldErrors?.note}
      />
      <FormField
        name="lookAgainOn"
        label="Look again on"
        type="date"
        min={earliest}
        max={latest}
        defaultValue={state.values?.lookAgainOn ?? earliest}
        errors={state.fieldErrors?.lookAgainOn}
      />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Set aside"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

/** Ends a set-aside early by moving its date to today. */
export function BringBackForm({ applicationId, conditionKey, today }: { applicationId: string; conditionKey: string; today: string }) {
  const [state, action, pending] = useFormAction(acknowledgeCondition, idleForm);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="applicationId" value={applicationId} />
      <input type="hidden" name="conditionKey" value={conditionKey} />
      <input type="hidden" name="note" value="Brought back" />
      <input type="hidden" name="lookAgainOn" value={today} />
      <Button type="submit" variant="ghost" size="sm" disabled={pending}>
        {pending ? "Saving…" : "Bring back"}
      </Button>
      {state.status === "error" && <FormMessage state={state} />}
    </form>
  );
}
