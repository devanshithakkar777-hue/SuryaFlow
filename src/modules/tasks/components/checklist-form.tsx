"use client";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { addStarterChecklists, saveChecklist } from "../actions";
import { formatItems, SECTIONS, type TemplateItem } from "../checklist";
import { SECTION_LABELS } from "../labels";

type Props = { checklist?: { id: string; name: string; items: TemplateItem[]; is_active: boolean } };

export function ChecklistForm({ checklist }: Props) {
  const [state, action, pending] = useFormAction(saveChecklist, idleForm);
  const id = checklist?.id ?? "new";
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="checklistId" value={checklist?.id ?? ""} />
      <FormField
        id={`${id}-name`}
        name="name"
        label="Name"
        autoComplete="off"
        defaultValue={state.values?.name ?? checklist?.name}
        errors={state.fieldErrors?.name}
      />
      <p className="text-xs text-muted-foreground">
        Write one item per line. Add (optional) at the end if the task can be finished without it.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {SECTIONS.map((section) => (
          <TextareaField
            key={section}
            id={`${id}-${section}`}
            name={section}
            label={SECTION_LABELS[section]}
            rows={4}
            defaultValue={state.values?.[section] ?? formatItems(checklist?.items ?? [], section)}
          />
        ))}
      </div>
      {checklist && (
        <label className="flex min-h-11 items-center gap-2.5">
          <input type="checkbox" name="isActive" defaultChecked={checklist.is_active} className="size-4 accent-primary" />
          Offer this checklist for new tasks
        </label>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : checklist ? "Save checklist" : "Add checklist"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function StarterButton() {
  const [state, action, pending] = useFormAction(addStarterChecklists, idleForm);
  return (
    <form action={action} className="space-y-3">
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Adding…" : "Add two example checklists"}
      </Button>
      <FormMessage state={state} />
    </form>
  );
}
