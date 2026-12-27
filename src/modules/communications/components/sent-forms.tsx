"use client";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SelectField } from "@/components/select-field";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { toOptions } from "@/modules/applications/labels";
import { recordSent, withdrawSent } from "../actions";
import { CHANNEL_LABELS } from "../labels";

type SentProps = { messageId: string; reviewedOn: string; today: string };

export function RecordSentForm({ messageId, reviewedOn, today }: SentProps) {
  const [state, action, pending] = useFormAction(recordSent, idleForm);
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="messageId" value={messageId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          name="channel"
          label="How you sent it"
          placeholder="Choose"
          options={toOptions(CHANNEL_LABELS)}
          defaultValue={state.values?.channel}
          errors={state.fieldErrors?.channel}
        />
        <FormField
          name="sentOn"
          label="Day you sent it"
          type="date"
          min={reviewedOn}
          max={today}
          defaultValue={state.values?.sentOn ?? today}
          errors={state.fieldErrors?.sentOn}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? "Saving…" : "Record as sent"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function WithdrawSentForm({ messageId }: { messageId: string }) {
  const [state, action, pending] = useFormAction(withdrawSent, idleForm);
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="messageId" value={messageId} />
      <TextareaField
        name="note"
        label="Why the entry was wrong"
        hint="The first entry stays in the history, with this one after it."
        defaultValue={state.values?.note}
        errors={state.fieldErrors?.note}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? "Saving…" : "Mark as not sent"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
