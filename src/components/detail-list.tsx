import { cn } from "@/lib/utils";

/** Label and value pairs. `columns` lays them out as a grid; without it they form one column of rows. */
export function DetailList({
  items,
  columns = false,
  className,
}: {
  items: readonly (readonly [label: string, value: React.ReactNode])[];
  columns?: boolean;
  className?: string;
}) {
  return (
    <dl className={cn("px-5 py-4", columns ? "grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4" : "space-y-3", className)}>
      {items.map(([label, value]) => (
        <div key={label} className={columns ? "min-w-0" : "grid grid-cols-[8.5rem_minmax(0,1fr)] gap-2"}>
          <dt className={columns ? "eyebrow mb-0.5" : "text-muted-foreground"}>{label}</dt>
          <dd className={cn("min-w-0 break-words", columns && "font-medium")}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
