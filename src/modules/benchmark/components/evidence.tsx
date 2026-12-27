import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";

const KINDS = {
  measured: { variant: "success", label: "Measured" },
  estimated: { variant: "warning", label: "Estimated" },
  missing: { variant: "neutral", label: "Not measured" },
  small: { variant: "warning", label: "Small sample" },
  synthetic: { variant: "neutral", label: "Synthetic data" },
} as const;

/** Says where a figure comes from. Every figure on the evaluation page has one. */
export function Evidence({ kind }: { kind: keyof typeof KINDS }) {
  // Measured is the normal state, so it stays plain and the exceptions stand out.
  if (kind === "measured") return <span className="text-xs text-muted-foreground">Measured</span>;
  return <Badge variant={KINDS[kind].variant}>{KINDS[kind].label}</Badge>;
}

/** One labelled figure. A missing value is shown as not measured, never as zero. */
export function MeasureRow({
  label,
  how,
  value,
  kind = "measured",
}: {
  label: string;
  /** How the figure is worked out. */
  how?: string;
  value: React.ReactNode;
  kind?: "measured" | "estimated";
}) {
  const missing = value === null || value === undefined;
  return (
    <TableRow>
      <TableCell className="py-2.5 whitespace-normal">
        {label}
        {how && <span className="block text-xs text-muted-foreground">{how}</span>}
      </TableCell>
      <TableCell className="py-2.5 font-medium whitespace-normal tabular-nums">{missing ? "" : value}</TableCell>
      <TableCell className="py-2.5 text-right">
        <Evidence kind={missing ? "missing" : kind} />
      </TableCell>
    </TableRow>
  );
}
