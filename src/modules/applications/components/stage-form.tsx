"use client";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SelectField } from "@/components/select-field";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { recordStage } from "../actions";
import { SOURCE_LABELS, toOptions } from "../labels";

type Option = { value: string; label: string };
type Props = {
  kind: "advance" | "move_back" | "import";
  applicationId: string;
  currentStageId: string;
  stages: Option[];
  evidence: Option[];
  today: string;
};

const TEXT = {
  advance: { submit: "Record stage", note: "Note (optional)" },
  move_back: { submit: "Move back", note: "Why it moved back" },
  import: { submit: "Record past stage", note: "Where this comes from" },
};

export function StageForm({ kind, applicationId, currentStageId, stages, evidence, today }: Props) {
  const [state, action, pending] = useFormAction(recordStage, idleForm);
  const field = (name: string, initial?: string) => ({
    id: `${kind}-${name}`,
    name,
    defaultValue: state.values?.[name] ?? initial,
    errors: state.fieldErrors?.[name],
  });
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="applicationId" value={applicationId} />
      <input type="hidden" name="expectedStageId" value={currentStageId} />
      <SelectField {...field("toStageId", stages[0]?.value)} label="Stage reached" options={stages} />
      <FormField {...field("occurredOn", today)} label="Date it happened" type="date" max={today} />
      <SelectField
        {...field("source")}
        label="How we know"
        placeholder="Choose"
        options={toOptions(SOURCE_LABELS)}
      />
      <SelectField
        {...field("evidenceDocumentId")}
        label={kind === "advance" ? "Evidence" : "Evidence (optional)"}
        hint={
          kind === "advance"
            ? "Needed for stages that happen outside our office. Upload the file first, then choose it here."
            : undefined
        }
        placeholder="None"
        options={evidence}
      />
      <div className="sm:col-span-2">
        <TextareaField {...field("note")} label={TEXT[kind].note} />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : TEXT[kind].submit}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
