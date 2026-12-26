"use client";

import { useActionState } from "react";
import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { changePassword } from "@/modules/identity/actions";

export function AccountPanel({ email }: { email: string }) {
  return (
    <section aria-labelledby="password-heading" className="max-w-sm space-y-4 rounded-md border bg-card p-4">
      <div>
        <h2 id="password-heading">Change password</h2>
        <p className="text-muted-foreground">Signed in as {email}</p>
      </div>
      <PasswordForm />
    </section>
  );
}

function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, idleForm);
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormField
        name="currentPassword"
        label="Current password"
        type="password"
        autoComplete="current-password"
        errors={state.fieldErrors?.currentPassword}
      />
      <FormField
        name="newPassword"
        label="New password"
        type="password"
        autoComplete="new-password"
        hint="At least 10 characters"
        errors={state.fieldErrors?.newPassword}
      />
      <FormField
        name="confirmPassword"
        label="Repeat new password"
        type="password"
        autoComplete="new-password"
        errors={state.fieldErrors?.confirmPassword}
      />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Changing…" : "Change password"}
      </Button>
    </form>
  );
}
