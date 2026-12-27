"use client";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { Section } from "@/components/section";
import { ThemeChoice } from "@/components/theme-choice";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { changePassword } from "@/modules/identity/actions";

export function AccountPanel({ email }: { email: string }) {
  return (
    <div className="max-w-md space-y-6">
      <Section id="password-heading" title="Change password" note={`Signed in as ${email}`}>
        <div className="p-5">
          <PasswordForm />
        </div>
      </Section>
      <Section id="appearance-heading" title="Appearance" note="On this device only">
        <div className="p-5">
          <ThemeChoice />
        </div>
      </Section>
    </div>
  );
}

function PasswordForm() {
  const [state, action, pending] = useFormAction(changePassword, idleForm);
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormField
        name="currentPassword"
        required
        label="Current password"
        type="password"
        autoComplete="current-password"
        errors={state.fieldErrors?.currentPassword}
      />
      <FormField
        name="newPassword"
        required
        label="New password"
        type="password"
        autoComplete="new-password"
        hint="At least 10 characters"
        errors={state.fieldErrors?.newPassword}
      />
      <FormField
        name="confirmPassword"
        required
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
