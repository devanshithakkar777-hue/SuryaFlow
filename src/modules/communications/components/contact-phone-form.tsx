"use client";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { saveContactPhone } from "../actions";

export function ContactPhoneForm({ phone }: { phone: string | null }) {
  const [state, action, pending] = useFormAction(saveContactPhone, idleForm);
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormField
        key={state.values?.contactPhone ?? phone ?? ""}
        name="contactPhone"
        label="Office number for customers"
        type="tel"
        hint="Every new message asks customers to call this number. Leave it empty to show none."
        defaultValue={state.values?.contactPhone ?? phone ?? ""}
        errors={state.fieldErrors?.contactPhone}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save number"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
