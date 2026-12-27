import { cn } from "@/lib/utils";

type Props = {
  /** Position of the current stage, from 1. */
  step: number;
  total: number;
  /** Name of the current stage. */
  label: string;
  /** Hide the words when the stage name already stands beside the track. */
  bare?: boolean;
  className?: string;
};

/** How far an application is: passed stages in green, the current one in amber. The same line on every page. */
export function StageTrack({ step, total, label, bare = false, className }: Props) {
  return (
    <div className={cn("min-w-0", className)}>
      {!bare && (
        <p className="mb-1.5 flex items-baseline justify-between gap-3">
          <span className="min-w-0 break-words">{label}</span>
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {step} of {total}
          </span>
        </p>
      )}
      {bare && (
        <span className="sr-only">
          Stage {step} of {total}
        </span>
      )}
      <div className="flex h-1.5 gap-0.5" aria-hidden>
        {Array.from({ length: total }, (_, index) => (
          <span
            key={index}
            className={cn(
              "flex-1 rounded-full",
              index + 1 < step ? "bg-chart-1" : index + 1 === step ? "bg-solar" : "bg-secondary",
            )}
          />
        ))}
      </div>
    </div>
  );
}
