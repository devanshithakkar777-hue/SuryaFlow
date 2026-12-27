"use client";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SelectField } from "@/components/select-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { recordIntakeStatus } from "@/modules/scheme/actions";
import { INTAKE_LABELS } from "@/modules/scheme/labels";

export function IntakeForm({ schemeCode, today }: { schemeCode: string; today: string }) {
  const [state, action, pending] = useFormAction(recordIntakeStatus, idleForm);
  const field = (name: string, initial = "") => ({
    name,
    defaultValue: state.values?.[name] ?? initial,
    errors: state.fieldErrors?.[name],
  });
  return (
    <form action={action} className="grid max-w-3xl gap-4 sm:grid-cols-2" noValidate>
      <input type="hidden" name="schemeCode" value={schemeCode} />
      <SelectField
        {...field("status")}
        label="Status"
        placeholder="Choose"
        options={Object.entries(INTAKE_LABELS).map(([value, label]) => ({ value, label }))}
      />
      <FormField {...field("effectiveOn", today)} label="Date it applies from" type="date" />
      <FormField
        {...field("sourceTitle")}
        label="Where you saw this"
        hint="For example, National Portal home page, checked by you."
        autoComplete="off"
      />
      <FormField {...field("sourceUrl")} label="Link (optional)" type="url" autoComplete="off" />
      <div className="sm:col-span-2">
        <FormField {...field("note")} label="Note (optional)" autoComplete="off" />
      </div>
      <label className="flex min-h-11 items-center gap-2 sm:col-span-2 md:min-h-0">
        <input
          type="checkbox"
          name="official"
          defaultChecked={state.values?.official === "on"}
          className="size-4 accent-primary"
        />
        This is an official source
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Record status"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
