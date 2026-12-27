"use client";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { saveMonitoringSettings } from "../actions";

type Props = { initial: Record<"inactivityDays" | "externalWaitDays" | "documentGraceDays" | "officialWarningDays", number>; canEdit: boolean };

export function MonitoringSettingsForm({ initial, canEdit }: Props) {
  const [state, action, pending] = useFormAction(saveMonitoringSettings, idleForm);
  const field = (name: keyof Props["initial"], min: number, max: number) => ({
    name,
    type: "number",
    inputMode: "numeric" as const,
    min,
    max,
    disabled: !canEdit,
    defaultValue: state.values?.[name] ?? initial[name],
    errors: state.fieldErrors?.[name],
  });
  return (
    <form action={action} className="grid gap-5 p-5 sm:grid-cols-2" noValidate>
      <FormField
        {...field("inactivityDays", 1, 90)}
        label="Days without progress, when we act next"
        hint="Counted from the last stage, verified document or finished task."
      />
      <FormField
        {...field("externalWaitDays", 1, 90)}
        label="Days without progress, when someone else acts next"
        hint="The customer, the DISCOM or the government."
      />
      <FormField
        {...field("documentGraceDays", 0, 30)}
        label="Days before raising a document"
        hint="For missing and unreviewed ones. 0 raises them at once."
      />
      <FormField
        {...field("officialWarningDays", 1, 14)}
        label="Days of warning before an official limit"
        hint="The limit itself comes from the scheme rules and cannot be changed here."
      />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        {canEdit ? (
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
        ) : (
          <p className="text-muted-foreground">Only an owner can change these.</p>
        )}
        <FormMessage state={state} />
      </div>
    </form>
  );
}
