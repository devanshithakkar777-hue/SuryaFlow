"use client";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SelectField } from "@/components/select-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { addMember } from "@/modules/identity/actions";
import { ROLE_LABELS, STAFF_ROLES } from "@/modules/identity/roles";

export function AddMemberForm() {
  const [state, action, pending] = useFormAction(addMember, idleForm);
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormField
        name="fullName"
        label="Full name"
        autoComplete="off"
        defaultValue={state.values?.fullName}
        errors={state.fieldErrors?.fullName}
      />
      <FormField
        name="email"
        label="Email"
        type="email"
        autoComplete="off"
        defaultValue={state.values?.email}
        errors={state.fieldErrors?.email}
      />
      <SelectField
        name="role"
        label="Role"
        options={STAFF_ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] }))}
        defaultValue={state.values?.role ?? "coordinator"}
        errors={state.fieldErrors?.role}
      />
      <FormField
        name="password"
        label="First password"
        type="password"
        autoComplete="new-password"
        hint="At least 10 characters. Ask them to change it after signing in."
        errors={state.fieldErrors?.password}
      />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add member"}
      </Button>
    </form>
  );
}
