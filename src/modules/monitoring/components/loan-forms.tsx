"use client";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SelectField } from "@/components/select-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { recordLoanDate, takeBackLoanDate } from "../actions";

type Option = { value: string; label: string };

export function LoanDateForm({ applicationId, today, kinds, sources }: { applicationId: string; today: string; kinds: Option[]; sources: Option[] }) {
  const [state, action, pending] = useFormAction(recordLoanDate, idleForm);
  const field = (name: string) => ({
    id: `loan-${name}`,
    name,
    defaultValue: state.status === "success" ? "" : (state.values?.[name] ?? ""),
    errors: state.fieldErrors?.[name],
  });
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <input type="hidden" name="applicationId" value={applicationId} />
      <SelectField {...field("kind")} label="What happened" placeholder="Choose" options={kinds} />
      <FormField {...field("occurredOn")} label="Date" type="date" max={today} />
      <SelectField {...field("source")} label="How you know" placeholder="Choose" options={sources} />
      <FormField {...field("note")} label="Note (optional)" autoComplete="off" />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Record date"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function TakeBackForm({ applicationId, kind }: { applicationId: string; kind: string }) {
  const [state, action, pending] = useFormAction(takeBackLoanDate, idleForm);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3" noValidate>
      <input type="hidden" name="applicationId" value={applicationId} />
      <input type="hidden" name="kind" value={kind} />
      <div className="min-w-0 flex-1 basis-56">
        <FormField
          id={`take-back-${kind}`}
          name="note"
          label="Why the date is wrong"
          autoComplete="off"
          defaultValue={state.values?.note ?? ""}
          errors={state.fieldErrors?.note}
        />
      </div>
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Saving…" : "Take back"}
      </Button>
      {state.status === "error" && <FormMessage state={state} />}
    </form>
  );
}
