import type { FormState } from "@/lib/form-state";
import { cn } from "@/lib/utils";

export function FormMessage({ state }: { state: FormState }) {
  return (
    <div aria-live="polite">
      {state.message && (
        <p className={cn("text-sm", state.status === "error" ? "text-destructive" : "text-success")}>
          {state.message}
        </p>
      )}
    </div>
  );
}
