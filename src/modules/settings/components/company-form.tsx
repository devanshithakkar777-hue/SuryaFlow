"use client";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { saveCompany } from "../actions";

export function CompanyForm({ company }: { company: { name: string; address: string | null; email: string | null } }) {
  const [state, action, pending] = useFormAction(saveCompany, idleForm);
  return (
    <form action={action} className="space-y-4 p-5" noValidate>
      <FormField
        name="name"
        label="Company name"
        required
        autoComplete="organization"
        hint="Shown in the menu and in customer messages."
        defaultValue={state.values?.name ?? company.name}
        errors={state.fieldErrors?.name}
      />
      <TextareaField
        name="address"
        label="Office address"
        autoComplete="street-address"
        defaultValue={state.values?.address ?? company.address ?? ""}
        errors={state.fieldErrors?.address}
      />
      <FormField
        name="email"
        label="Office email"
        type="email"
        autoComplete="off"
        defaultValue={state.values?.email ?? company.email ?? ""}
        errors={state.fieldErrors?.email}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save company details"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
