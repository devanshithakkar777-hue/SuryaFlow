import type { MethodSummary, RoundSummary } from "../summary";

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

type Props = { manual: MethodSummary; assisted: MethodSummary; summary: RoundSummary };

/** Average time per case for both methods on one scale. The table below holds the same numbers. */
export function TimeComparison({ manual, assisted, summary }: Props) {
  const longest = Math.max(manual.averageTotalMs, assisted.averageTotalMs, 1);
  const width = (ms: number) => ({ width: `${(100 * ms) / longest}%` });
  const rows = [
    { label: "By hand", method: manual },
    { label: "With AI help", method: assisted },
  ];
  return (
    <figure className="space-y-4 border-b px-5 py-5">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <span className="font-medium">Average time per case, {summary.trials} cases</span>
        <span className="flex gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-chart-1" aria-hidden /> Person&apos;s time
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-chart-2" aria-hidden /> AI time
          </span>
        </span>
      </figcaption>
      <div className="space-y-3">
        {rows.map(({ label, method }) => (
          <div
            key={label}
            title={`${label}: person ${seconds(method.averageHumanMs)}, AI ${seconds(method.averageAiMs)}`}
            className="grid grid-cols-[6rem_minmax(0,1fr)_4.5rem] items-center gap-3"
          >
            <span>{label}</span>
            <span className="flex h-5 gap-0.5" aria-hidden>
              <span className="bg-chart-1 last:rounded-r" style={width(method.averageHumanMs)} />
              {method.averageAiMs > 0 && <span className="rounded-r bg-chart-2" style={width(method.averageAiMs)} />}
            </span>
            <span className="text-right font-semibold tabular-nums">{seconds(method.averageTotalMs)}</span>
          </div>
        ))}
      </div>
    </figure>
  );
}
