import { CircleAlert, CircleCheck } from "lucide-react";
import type { FormState } from "@/lib/form-state";
import { cn } from "@/lib/utils";

export function FormMessage({ state }: { state: FormState }) {
  const failed = state.status === "error";
  const Icon = failed ? CircleAlert : CircleCheck;
  return (
    <div aria-live="polite">
      {state.message && (
        <p
          className={cn(
            "flex items-start gap-2 rounded-lg px-3 py-2",
            failed ? "bg-destructive-surface text-destructive" : "bg-success-surface text-success",
          )}
        >
          <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{state.message}</span>
        </p>
      )}
    </div>
  );
}
