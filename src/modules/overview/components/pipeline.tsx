import Link from "next/link";
import { EmptyState } from "@/components/states";
import { listHref } from "@/lib/search-params";
import { cn } from "@/lib/utils";
import type { PipelineStage } from "../queries";

/** How many active applications wait at each stage. Each row opens that part of the list. */
export function Pipeline({ stages, ownerId }: { stages: PipelineStage[]; ownerId: string }) {
  const longest = Math.max(...stages.map((stage) => stage.onTrack + stage.needAttention), 0);
  if (longest === 0) {
    return (
      <EmptyState title="No active applications">Each stage shows here once applications are under way.</EmptyState>
    );
  }
  const width = (count: number) => ({ width: `${(100 * count) / longest}%` });
  return (
    <div className="px-2 py-3">
      <p className="flex gap-4 px-3 pb-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-chart-1" aria-hidden /> On track
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-chart-2" aria-hidden /> Needs attention
        </span>
      </p>
      <ol>
        {stages.map(({ code, label, onTrack, needAttention }) => {
          const total = onTrack + needAttention;
          const row = "grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_1.5rem] items-center gap-3 rounded-md px-3 py-1.5";
          if (total === 0) {
            return (
              <li key={code} className={cn(row, "text-muted-foreground")}>
                <span className="truncate" title={label}>
                  {label}
                </span>
                <span className="h-px bg-border" aria-hidden />
                <span className="text-right tabular-nums">0</span>
              </li>
            );
          }
          const summary = `${onTrack} on track, ${needAttention} ${needAttention === 1 ? "needs" : "need"} attention`;
          return (
            <li key={code}>
              <Link
                href={listHref("/applications", { stage: code, owner: ownerId })}
                title={`${label}: ${summary}`}
                className={cn(
                  row,
                  "transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
                )}
              >
                <span className="truncate">{label}</span>
                <span className="flex h-3.5 gap-0.5" aria-hidden>
                  {onTrack > 0 && <span className="bg-chart-1 last:rounded-r" style={width(onTrack)} />}
                  {needAttention > 0 && <span className="rounded-r bg-chart-2" style={width(needAttention)} />}
                </span>
                <span className="text-right font-semibold tabular-nums">
                  {total}
                  <span className="sr-only">: {summary}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
