import { cn } from "@/lib/utils";

export type SummaryFigure = { label: string; value: number; note: string; urgent?: boolean };

/** Headline counts in one bordered strip, two by two on a phone. */
export function SummaryStrip({ figures }: { figures: SummaryFigure[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border bg-border lg:grid-cols-4">
      {figures.map((figure) => (
        <div key={figure.label} className="flex flex-col bg-card px-4 py-3">
          <dt className="text-xs font-medium text-muted-foreground">{figure.label}</dt>
          <dd>
            <span
              className={cn(
                "block text-2xl leading-8 font-semibold tabular-nums",
                figure.urgent && figure.value > 0 && "text-destructive",
              )}
            >
              {figure.value}
            </span>
            <span className="block text-xs text-muted-foreground">{figure.note}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
