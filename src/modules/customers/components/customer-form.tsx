"use client";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { UnsavedChanges } from "@/components/unsaved-changes";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { saveCustomer, type CustomerFormState } from "../actions";
import { DuplicateList } from "./duplicate-list";

type Customer = { id: string; fullName: string; phone: string; email: string | null };

export function CustomerForm({ customer }: { customer?: Customer }) {
  const [state, action, pending] = useFormAction<CustomerFormState>(saveCustomer, idleForm);
  const values = state.values;
  return (
    <form action={action} className="max-w-md space-y-4" noValidate>
      <UnsavedChanges />
      <input type="hidden" name="customerId" value={customer?.id ?? ""} />
      <FormField
        name="fullName"
        required
        label="Full name"
        hint="As it appears on the electricity bill."
        autoComplete="off"
        defaultValue={values?.fullName ?? customer?.fullName}
        errors={state.fieldErrors?.fullName}
      />
      <FormField
        name="phone"
        required
        label="Mobile number"
        type="tel"
        autoComplete="off"
        defaultValue={values?.phone ?? customer?.phone}
        errors={state.fieldErrors?.phone}
      />
      <FormField
        name="email"
        label="Email (optional)"
        type="email"
        autoComplete="off"
        defaultValue={values?.email ?? customer?.email ?? ""}
        errors={state.fieldErrors?.email}
      />
      <FormMessage state={state} />
      {state.duplicates && (
        <div className="space-y-3 rounded-lg border border-warning/40 bg-warning-surface p-4">
          <DuplicateList duplicates={state.duplicates} />
          <label className="flex min-h-11 items-center gap-2 md:min-h-0">
            <input type="checkbox" name="duplicateConfirmed" className="size-4 shrink-0 accent-primary" />
            This is a different person. Save anyway
          </label>
        </div>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : customer ? "Save changes" : "Add customer"}
      </Button>
    </form>
  );
}
