"use client";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SelectField } from "@/components/select-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { addFollowUp } from "../actions";

type Props = {
  source: "message" | "contact";
  sourceId: string;
  suggested: { title: string; dueOn: string; assigneeId: string };
  people: { value: string; label: string }[];
  today: string;
};

export function FollowUpForm({ source, sourceId, suggested, people, today }: Props) {
  const [state, action, pending] = useFormAction(addFollowUp, idleForm);
  const field = (name: keyof typeof suggested) => ({
    name,
    defaultValue: state.values?.[name] ?? suggested[name],
    errors: state.fieldErrors?.[name],
  });
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="source" value={source} />
      <input type="hidden" name="sourceId" value={sourceId} />
      <FormField {...field("title")} label="What to do" maxLength={160} autoComplete="off" />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField {...field("dueOn")} label="On" type="date" min={today} />
        <SelectField {...field("assigneeId")} label="Who does it" options={people} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? "Saving…" : "Add reminder"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
