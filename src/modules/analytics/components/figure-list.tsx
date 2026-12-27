type Figure = { label: string; value: number; note?: string };

/** Counts with the words that say what they include. */
export function FigureList({ items }: { items: Figure[] }) {
  return (
    <dl className="divide-y">
      {items.map(({ label, value, note }) => (
        <div key={label} className="flex items-baseline justify-between gap-6 px-5 py-2.5">
          <dt>
            {label}
            {note && <span className="block text-xs text-muted-foreground">{note}</span>}
          </dt>
          <dd className="text-base font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
