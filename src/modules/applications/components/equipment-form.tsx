"use client";

import { useState } from "react";
import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SelectField } from "@/components/select-field";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { idleForm, type FormState } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { removeEquipment, saveEquipment } from "../actions";
import { EQUIPMENT_LABELS, toOptions } from "../labels";
import type { ApplicationDetail } from "../queries";

type Item = ApplicationDetail["equipment"][number];

/** Adds an entry, or changes `item`. */
export function EquipmentForm({ applicationId, item }: { applicationId: string; item?: Item }) {
  // One id for each new entry, so sending the form twice saves it once.
  const [newId, setNewId] = useState(() => crypto.randomUUID());
  const [state, action, pending] = useFormAction(async (previous: FormState, form: FormData) => {
    const result = await saveEquipment(previous, form);
    if (result.status === "success" && !item) setNewId(crypto.randomUUID());
    return result;
  }, idleForm);
  const prefix = item?.id ?? "new-equipment";
  const initial: Record<string, string> = {
    kind: item?.kind ?? "",
    make: item?.make ?? "",
    model: item?.model ?? "",
    quantity: String(item?.quantity ?? 1),
    serialNumbers: item?.serial_numbers.join("\n") ?? "",
  };
  const field = (name: string) => ({
    id: `${prefix}-${name}`,
    name,
    defaultValue: (state.status === "error" ? state.values?.[name] : undefined) ?? initial[name],
    errors: state.fieldErrors?.[name],
  });
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="applicationId" value={applicationId} />
      <input type="hidden" name="equipmentId" value={item?.id ?? newId} suppressHydrationWarning />
      <input type="hidden" name="expectedUpdatedAt" value={item?.updated_at ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField {...field("kind")} label="Equipment type" placeholder="Choose" options={toOptions(EQUIPMENT_LABELS)} />
        <FormField {...field("quantity")} label="Quantity" inputMode="numeric" autoComplete="off" />
        <FormField {...field("make")} label="Make" autoComplete="off" />
        <FormField {...field("model")} label="Model" autoComplete="off" />
      </div>
      <TextareaField
        {...field("serialNumbers")}
        label="Serial numbers (optional)"
        hint="One on each line, copied from the label. You can add them later."
        rows={3}
        spellCheck={false}
        className="font-mono"
      />
      <FormMessage state={state} />
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Saving…" : item ? "Save equipment" : "Record equipment"}
      </Button>
    </form>
  );
}

export function RemoveEquipmentForm({ equipmentId }: { equipmentId: string }) {
  const [state, action, pending] = useFormAction(removeEquipment, idleForm);
  return (
    <form action={action} className="space-y-3 border-t pt-5" noValidate>
      <input type="hidden" name="equipmentId" value={equipmentId} />
      <TextareaField
        id={`${equipmentId}-reason`}
        name="reason"
        label="Reason for removing this entry"
        hint="The entry leaves the list. It stays in the history with your reason."
        defaultValue={state.values?.reason}
        errors={state.fieldErrors?.reason}
      />
      <FormMessage state={state} />
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Removing…" : "Remove entry"}
      </Button>
    </form>
  );
}
