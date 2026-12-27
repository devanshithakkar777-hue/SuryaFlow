import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Report } from "../report";

type Props = { people: Report["workload"]; hrefFor?: (personId: string) => string };

/** What each person holds now. Not a performance measure. */
export function WorkloadTable({ people, hrefFor }: Props) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Person</TableHead>
          <TableHead className="text-right">Unfinished tasks</TableHead>
          <TableHead className="text-right">Blocked</TableHead>
          <TableHead className="text-right">Overdue</TableHead>
          <TableHead className="text-right">Due in 7 days</TableHead>
          <TableHead className="text-right">Responsible for cases</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {people.map((person) => (
          <TableRow key={person.id ?? "nobody"}>
            <TableCell>
              {person.id && hrefFor ? (
                <Link className="link" href={hrefFor(person.id)}>
                  {person.full_name}
                </Link>
              ) : (
                (person.full_name ?? "Nobody assigned")
              )}
              {!person.is_active && (
                <span className="block text-xs text-destructive">Access is off. Give this work to someone else.</span>
              )}
            </TableCell>
            {([person.unfinished, person.blocked, person.overdue, person.due_soon] as const).map((value, index) => (
              <TableCell
                key={index}
                className={
                  index === 2 && value > 0
                    ? "text-right font-semibold text-destructive tabular-nums"
                    : "text-right tabular-nums"
                }
              >
                {value}
              </TableCell>
            ))}
            <TableCell className="text-right tabular-nums">{person.id ? person.applications : "Not applicable"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
