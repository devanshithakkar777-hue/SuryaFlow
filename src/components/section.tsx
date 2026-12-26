type Props = { id: string; title: string; note?: React.ReactNode; children: React.ReactNode };

/** A titled white work surface. */
export function Section({ id, title, note, children }: Props) {
  return (
    <section aria-labelledby={id} className="min-w-0 rounded-md border bg-card">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-b px-4 py-2.5">
        <h2 id={id}>{title}</h2>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </div>
      {children}
    </section>
  );
}
