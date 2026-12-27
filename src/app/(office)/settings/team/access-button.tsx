"use client";

import { startTransition } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { setMemberActive } from "@/modules/identity/actions";

export function AccessButton({ memberId, name, active }: { memberId: string; name: string; active: boolean }) {
  const [state, action, pending] = useFormAction(setMemberActive, idleForm);
  const label = active ? "Turn off access" : "Restore access";

  function apply() {
    const form = new FormData();
    form.set("memberId", memberId);
    form.set("active", String(!active));
    startTransition(() => action(form));
  }

  return (
    <div>
      {active ? (
        <ConfirmDialog
          trigger={
            <Button variant="outline" size="sm" disabled={pending} aria-label={`${label} for ${name}`}>
              {label}
            </Button>
          }
          title={`Turn off access for ${name}?`}
          confirmLabel="Turn off access"
          destructive
          onConfirm={apply}
        >
          They are signed out on their next step. Their records and history stay, and you can restore access later.
        </ConfirmDialog>
      ) : (
        <Button variant="outline" size="sm" disabled={pending} onClick={apply} aria-label={`${label} for ${name}`}>
          {label}
        </Button>
      )}
      {state.status === "error" && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {state.message}
        </p>
      )}
    </div>
  );
}
