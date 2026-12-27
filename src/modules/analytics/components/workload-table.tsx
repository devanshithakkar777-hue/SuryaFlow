import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { recordsHref, type FigureName } from "../figures";
import type { AnalyticsFilters } from "../filters";
import type { Report } from "../report";
import { CountLink } from "./count-link";

const COLUMNS = [
  { key: "unfinished", label: "Unfinished tasks", figure: "tasks_unfinished" },
  { key: "blocked", label: "Blocked", figure: "tasks_blocked" },
  { key: "overdue", label: "Overdue", figure: "tasks_overdue" },
  { key: "due_soon", label: "Due in 7 days", figure: "tasks_due_soon" },
] as const satisfies { key: keyof Report["workload"][number]; label: string; figure: FigureName }[];

/** What each person holds now. Not a performance measure. */
export function WorkloadTable({ people, filters }: { people: Report["workload"]; filters: AnalyticsFilters }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Person</TableHead>
          {COLUMNS.map((column) => (
            <TableHead key={column.key} className="text-right">
              {column.label}
            </TableHead>
          ))}
          <TableHead className="text-right">Responsible for applications</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {people.map((person) => {
          const name = person.full_name ?? "Nobody assigned";
          const theirs = { ...filters, personId: person.id ?? "" };
          return (
            <TableRow key={person.id ?? "nobody"}>
              <TableCell>
                {name}
                {!person.is_active && (
                  <span className="block text-xs text-destructive">Access is off. Give this work to someone else.</span>
                )}
              </TableCell>
              {COLUMNS.map(({ key, label, figure }) => (
                <TableCell key={key} className="text-right">
                  <CountLink
                    value={person[key]}
                    href={recordsHref(figure, theirs, { nobody: person.id === null })}
                    label={`${label}, ${name}`}
                    className={key === "overdue" && person.overdue > 0 ? "font-semibold text-destructive" : undefined}
                  />
                </TableCell>
              ))}
              <TableCell className="text-right">
                {person.id ? (
                  <CountLink
                    value={person.applications}
                    href={recordsHref("active", theirs)}
                    label={`active applications, ${name}`}
                  />
                ) : (
                  <span className="text-muted-foreground">Not applicable</span>
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
