"use client";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SelectField } from "@/components/select-field";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { UnsavedChanges } from "@/components/unsaved-changes";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { toOptions } from "@/modules/applications/labels";
import { logContact, withdrawContact } from "../actions";
import { CONTACT_CHANNEL_LABELS, CONTACT_TOPIC_LABELS } from "../labels";

type Props = { customerId: string; customerName: string; applicationId: string | null; today: string };

/** Records that a customer got in touch. */
export function ContactForm({ customerId, customerName, applicationId, today }: Props) {
  const [state, action, pending] = useFormAction(logContact, idleForm);
  const field = (name: string, initial = "") => ({
    name,
    defaultValue: state.values?.[name] ?? initial,
    errors: state.fieldErrors?.[name],
  });
  return (
    <form action={action} className="grid gap-4 p-5 sm:grid-cols-2" noValidate>
      <UnsavedChanges />
      <input type="hidden" name="customerId" value={customerId} />
      <input type="hidden" name="applicationId" value={applicationId ?? ""} />
      <SelectField
        {...field("channel")}
        label="How they got in touch"
        placeholder="Choose"
        options={toOptions(CONTACT_CHANNEL_LABELS)}
        required
      />
      <SelectField
        {...field("topic")}
        label="What it was about"
        placeholder="Choose"
        options={toOptions(CONTACT_TOPIC_LABELS)}
        required
      />
      <FormField {...field("contactedOn", today)} label="Day" type="date" max={today} required />
      <FormField {...field("contactedAt")} label="Time (optional)" type="time" />
      <div className="sm:col-span-2">
        <FormField
          {...field("contactName")}
          label="Who it was (optional)"
          hint={`Leave it empty if it was ${customerName}.`}
          maxLength={80}
          autoComplete="off"
        />
      </div>
      <div className="sm:col-span-2">
        <TextareaField
          {...field("summary")}
          label="What they asked or told you"
          rows={5}
          maxLength={1000}
          hint="Only the office can read this. Leave out identity, bank and consumer numbers."
          required
        />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save contact"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function WithdrawContactForm({ contactId }: { contactId: string }) {
  const [state, action, pending] = useFormAction(withdrawContact, idleForm);
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="contactId" value={contactId} />
      <TextareaField
        name="reason"
        label="Why the entry is wrong"
        hint="The entry stays readable and is marked as wrong."
        defaultValue={state.values?.reason}
        errors={state.fieldErrors?.reason}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? "Saving…" : "Mark as wrong"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
