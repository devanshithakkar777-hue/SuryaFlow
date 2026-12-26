"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { setMemberActive } from "@/modules/identity/actions";

export function AccessButton({ memberId, name, active }: { memberId: string; name: string; active: boolean }) {
  const [state, action, pending] = useActionState(setMemberActive, idleForm);
  const label = active ? "Turn off access" : "Restore access";
  return (
    <form action={action}>
      <input type="hidden" name="memberId" value={memberId} />
      <input type="hidden" name="active" value={String(!active)} />
      <Button type="submit" variant="outline" size="sm" disabled={pending} aria-label={`${label} for ${name}`}>
        {label}
      </Button>
      {state.status === "error" && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {state.message}
        </p>
      )}
    </form>
  );
}
