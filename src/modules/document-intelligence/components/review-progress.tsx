import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReviewStep } from "../next-step";

const STATE = { done: "Done", now: "Now", later: "Later" } as const;

/** Where this document is on its way to a decision. */
export function ReviewProgress({ steps }: { steps: ReviewStep[] }) {
  return (
    <ol aria-label="Steps to a decision" className="surface grid gap-px overflow-clip bg-border sm:grid-cols-4">
      {steps.map(({ label, state }, index) => (
        <li
          key={index}
          aria-current={state === "now" ? "step" : undefined}
          className={cn(
            "flex items-center gap-2.5 border-solar bg-card px-4 py-2.5 sm:flex-col sm:items-start sm:gap-1.5 sm:py-3",
            state === "now" && "max-sm:border-l-3 sm:border-t-3 sm:pt-2.25",
          )}
        >
          <span
            className={cn(
              "flex size-5 shrink-0 items-center justify-center rounded-full border text-[0.6875rem] font-semibold tabular-nums",
              state === "done" && "border-transparent bg-success-surface text-success",
              state === "now" && "border-transparent bg-primary text-primary-foreground",
              state === "later" && "text-muted-foreground",
            )}
          >
            {state === "done" ? <Check className="size-3" strokeWidth={3} aria-hidden /> : index + 1}
          </span>
          <span className={cn("text-[0.8125rem] leading-5", state === "now" ? "font-medium" : "text-muted-foreground")}>
            <span className="sr-only">{STATE[state]}: </span>
            {label}
          </span>
        </li>
      ))}
    </ol>
  );
}
