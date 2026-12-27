import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ComparisonRow } from "../comparison";

const STATES = {
  match: { label: "Matches", variant: null },
  variant: { label: "Short form", variant: "warning" },
  mismatch: { label: "Mismatch", variant: "danger" },
  missing: { label: "Missing", variant: "warning" },
  not_comparable: { label: "Cannot compare", variant: "neutral" },
} as const;

/** A match needs nobody, so it stays plain. */
function State({ state }: { state: ComparisonRow["state"] }) {
  const { label, variant } = STATES[state];
  return variant ? <Badge variant={variant}>{label}</Badge> : <span className="text-muted-foreground">{label}</span>;
}

/** The document beside what we already hold. Fixed rules decide each state, not the AI. */
export function ComparisonTable({ rows }: { rows: ComparisonRow[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Value</TableHead>
          <TableHead>On the document</TableHead>
          <TableHead>Expected</TableHead>
          <TableHead>Result</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.field}>
            <TableCell className="whitespace-normal">{row.label}</TableCell>
            <TableCell className="whitespace-normal">{row.shown ?? <span className="text-muted-foreground">Nothing</span>}</TableCell>
            <TableCell className="whitespace-normal">
              {row.expected}
              <span className="block text-xs text-muted-foreground">{row.source}</span>
            </TableCell>
            <TableCell>
              <State state={row.state} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
