import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDays, MIN_RECORDS, toDuration, type TimeStats } from "../report";
import { CountLink } from "./count-link";

type Row = { label: string; time: TimeStats; note?: React.ReactNode; href?: string };

/** How long finished work took. Every row shows how many records it rests on. */
export function DurationTable({ first, rows }: { first: string; rows: Row[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{first}</TableHead>
          <TableHead className="text-right">Records</TableHead>
          <TableHead className="text-right">Average</TableHead>
          <TableHead className="text-right">Typical (median)</TableHead>
          <TableHead className="text-right">Longest</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(({ label, time, note, href }) => {
          const duration = toDuration(time);
          return (
            <TableRow key={label}>
              <TableCell className="min-w-40 whitespace-normal">
                {label}
                {note && <span className="block text-xs text-muted-foreground">{note}</span>}
              </TableCell>
              <TableCell className="text-right">
                <CountLink value={duration.count} href={href} label={`records, ${label}`} />
              </TableCell>
              {duration.kind === "measured" ? (
                [duration.average, duration.median, duration.longest].map((days, index) => (
                  <TableCell key={index} className="text-right tabular-nums">
                    {formatDays(days)}
                  </TableCell>
                ))
              ) : (
                <TableCell colSpan={3} className="text-right text-muted-foreground">
                  {duration.count === 0
                    ? "No records in this period"
                    : `Not enough data: ${duration.count} of ${MIN_RECORDS} records`}
                </TableCell>
              )}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
