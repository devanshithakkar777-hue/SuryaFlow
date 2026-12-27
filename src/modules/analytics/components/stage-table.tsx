import Link from "next/link";
import { EmptyState } from "@/components/states";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ACTOR_LABELS } from "@/modules/applications/labels";
import { recordsHref, type FigureName } from "../figures";
import type { AnalyticsFilters } from "../filters";
import { formatDays, type Report } from "../report";
import { CountLink } from "./count-link";

/** Where applications stand now. The bar compares open applications between stages. */
export function StageTable({ stages, filters }: { stages: Report["stages"]; filters: AnalyticsFilters }) {
  if (stages.length === 0) {
    return <EmptyState title="No active applications match">Change the filters to see where applications wait.</EmptyState>;
  }
  const most = Math.max(...stages.map((stage) => stage.open_count), 1);
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Stage reached</TableHead>
          <TableHead>Open</TableHead>
          <TableHead className="text-right">On hold</TableHead>
          <TableHead className="text-right">Need attention</TableHead>
          <TableHead className="text-right">Average wait</TableHead>
          <TableHead className="text-right">Longest wait</TableHead>
          <TableHead>Next stage</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {stages.map((stage) => {
          const href = (figure: FigureName) => recordsHref(figure, filters, { stage: stage.stage_code });
          const label = `at ${stage.label}`;
          return (
            <TableRow key={stage.stage_code}>
              <TableCell className="min-w-44 whitespace-normal">
                <Link className="link" href={href("active")} prefetch={false}>
                  {stage.label}
                </Link>
              </TableCell>
              <TableCell>
                <span className="flex items-center gap-2">
                  <span className="w-5 text-right font-semibold">
                    <CountLink value={stage.open_count} href={href("open")} label={`open ${label}`} />
                  </span>
                  <span className="block w-20" aria-hidden>
                    <span
                      className="block h-2 rounded-r bg-chart-1"
                      style={{ width: `${(100 * stage.open_count) / most}%` }}
                    />
                  </span>
                </span>
              </TableCell>
              <TableCell className="text-right">
                <CountLink value={stage.on_hold_count} href={href("on_hold")} label={`on hold ${label}`} />
              </TableCell>
              <TableCell className="text-right">
                <CountLink value={stage.attention_count} href={href("needs_attention")} label={`need attention ${label}`} />
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {stage.waiting.average === null ? "None open" : formatDays(stage.waiting.average)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {stage.waiting.longest === null ? "None open" : formatDays(stage.waiting.longest)}
              </TableCell>
              <TableCell className="min-w-52 whitespace-normal">
                {stage.next_label ? (
                  <>
                    {stage.next_label}
                    <span className="block text-xs text-muted-foreground">
                      {stage.next_actor && `Done by: ${ACTOR_LABELS[stage.next_actor]}`}
                    </span>
                  </>
                ) : (
                  "Mark the application completed"
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
