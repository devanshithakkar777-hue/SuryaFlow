import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export type BreakdownGroup = { title: string; rows: { label: string; values: (string | null)[] }[] };

/** Grouped measures with one column per method. A missing figure says so. */
export function Breakdown({ columns, groups }: { columns: string[]; groups: BreakdownGroup[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Measure</TableHead>
          {columns.map((column) => (
            <TableHead key={column}>{column}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      {groups.map((group) => (
        <TableBody key={group.title} className="border-b last:border-b-0">
          <TableRow className="bg-muted/50 hover:bg-muted/50">
            <TableHead scope="colgroup" colSpan={columns.length + 1} className="h-9 text-foreground">
              {group.title}
            </TableHead>
          </TableRow>
          {group.rows.map(({ label, values }) => (
            <TableRow key={label}>
              <TableCell className="py-2.5 whitespace-normal">{label}</TableCell>
              {values.map((value, index) => (
                <TableCell key={columns[index]} className="py-2.5 font-medium whitespace-normal tabular-nums">
                  {value ?? <span className="text-muted-foreground">Not measured</span>}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      ))}
    </Table>
  );
}
