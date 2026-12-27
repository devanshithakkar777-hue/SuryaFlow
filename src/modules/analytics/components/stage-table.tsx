import Link from "next/link";
import { EmptyState } from "@/components/states";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ACTOR_LABELS } from "@/modules/applications/labels";
import { formatDays, type Report } from "../report";

/** Where cases stand now. The bar compares open cases between stages. */
export function StageTable({ stages, hrefFor }: { stages: Report["stages"]; hrefFor?: (stage: string) => string }) {
  if (stages.length === 0) {
    return <EmptyState title="No active applications match">Change the filters to see where cases wait.</EmptyState>;
  }
  const most = Math.max(...stages.map((stage) => stage.open_count), 1);
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Stage reached</TableHead>
          <TableHead>Open cases</TableHead>
          <TableHead className="text-right">On hold</TableHead>
          <TableHead className="text-right">Need attention</TableHead>
          <TableHead className="text-right">Average wait</TableHead>
          <TableHead className="text-right">Longest wait</TableHead>
          <TableHead>Next step</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {stages.map((stage) => (
          <TableRow key={stage.stage_code}>
            <TableCell className="min-w-44 whitespace-normal">
              {hrefFor ? (
                <Link className="link" href={hrefFor(stage.stage_code)}>
                  {stage.label}
                </Link>
              ) : (
                stage.label
              )}
            </TableCell>
            <TableCell>
              <span className="flex items-center gap-2">
                <span className="w-5 text-right font-semibold tabular-nums">{stage.open_count}</span>
                <span className="block w-20" aria-hidden>
                  <span
                    className="block h-3 rounded-r bg-chart-1"
                    style={{ width: `${(100 * stage.open_count) / most}%` }}
                  />
                </span>
              </span>
            </TableCell>
            <TableCell className="text-right tabular-nums">{stage.on_hold_count}</TableCell>
            <TableCell className="text-right tabular-nums">{stage.attention_count}</TableCell>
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
                "Mark the case completed"
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
