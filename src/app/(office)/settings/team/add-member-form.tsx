"use client";

import { useActionState } from "react";
import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { idleForm } from "@/lib/form-state";
import { addMember } from "@/modules/identity/actions";
import { ROLE_LABELS, STAFF_ROLES } from "@/modules/identity/roles";

export function AddMemberForm() {
  const [state, action, pending] = useActionState(addMember, idleForm);
  const roleError = state.fieldErrors?.role?.[0];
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
      <div className="space-y-1.5">
        <Label htmlFor="role">Role</Label>
        {/* The key resets the browser's choice to the submitted role after an error. */}
        <select
          key={state.values?.role ?? "empty"}
          id="role"
          name="role"
          defaultValue={state.values?.role ?? "coordinator"}
          aria-invalid={roleError ? true : undefined}
          aria-describedby={roleError ? "role-error" : undefined}
          className="h-9 w-full rounded-md border border-input bg-card px-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {STAFF_ROLES.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </select>
        {roleError && (
          <p id="role-error" className="text-xs text-destructive">
            {roleError}
          </p>
        )}
      </div>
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
