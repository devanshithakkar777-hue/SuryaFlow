type Props = {
  id: string;
  title: string;
  note?: React.ReactNode;
  /** A link or button at the end of the heading row. */
  action?: React.ReactNode;
  children: React.ReactNode;
};

/** A titled white work surface. */
export function Section({ id, title, note, action, children }: Props) {
  return (
    <section aria-labelledby={id} className="surface min-w-0 overflow-clip">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-5 py-3.5">
        <h2 id={id} className="scroll-mt-20">
          {title}
        </h2>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
        {action}
      </div>
      {children}
    </section>
  );
}
