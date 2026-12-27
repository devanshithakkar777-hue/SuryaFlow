"use client";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { saveTargets } from "../actions";
import type { StageTarget } from "../queries";

const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

/** Days from one stage to another. An empty field means that monitoring raises nothing for that stage. */
export function TargetsForm({ stages }: { stages: StageTarget[] }) {
  const [state, action, pending] = useFormAction(saveTargets, idleForm);
  return (
    <form action={action} className="space-y-5 p-5" noValidate>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {stages.map((stage) => (
          <FormField
            key={stage.code}
            name={stage.code}
            label={`${stage.label}, in days`}
            type="number"
            inputMode="numeric"
            min={1}
            max={stage.officialDays ?? 365}
            defaultValue={state.values?.[stage.code] ?? stage.days ?? ""}
            hint={[
              `Counted from “${stage.from}”.`,
              stage.officialDays !== null && `Official limit: ${days(stage.officialDays)}.`,
              stage.defaultDays !== null && `Standard: ${days(stage.defaultDays)}.`,
            ]
              .filter(Boolean)
              .join(" ")}
            errors={state.fieldErrors?.[stage.code]}
          />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save targets"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
