"use client";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SelectField } from "@/components/select-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { changeRole, resetPassword } from "@/modules/identity/actions";
import { ROLE_LABELS, STAFF_ROLES, type StaffRole } from "@/modules/identity/roles";

export function RoleForm({ memberId, role }: { memberId: string; role: StaffRole }) {
  const [state, action, pending] = useFormAction(changeRole, idleForm);
  return (
    <form action={action} className="space-y-4 p-5" noValidate>
      <input type="hidden" name="memberId" value={memberId} />
      <SelectField
        name="role"
        label="Role"
        options={STAFF_ROLES.map((value) => ({ value, label: ROLE_LABELS[value] }))}
        defaultValue={state.values?.role ?? role}
        hint="It applies from their next page. Moving between the office and the field needs their work handed over first."
        errors={state.fieldErrors?.role}
      />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save role"}
      </Button>
    </form>
  );
}

export function PasswordForm({ memberId }: { memberId: string }) {
  const [state, action, pending] = useFormAction(resetPassword, idleForm);
  return (
    <form action={action} className="space-y-4 p-5" noValidate>
      <input type="hidden" name="memberId" value={memberId} />
      <FormField
        name="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        hint="At least 10 characters. Ask them to change it after signing in. To stop access at once, turn off access."
        errors={state.fieldErrors?.password}
      />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Reset password"}
      </Button>
    </form>
  );
}
