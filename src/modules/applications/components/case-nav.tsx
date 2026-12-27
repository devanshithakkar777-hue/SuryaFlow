type Props = { items: { id: string; label: string; count?: number }[] };

/** Jumps to a part of the application page. It stays in view below the header while the page scrolls. */
export function CaseNav({ items }: Props) {
  return (
    <nav aria-label="On this page" className="sticky top-16 z-10 -mx-1 mb-4 bg-background/95 px-1 py-2 backdrop-blur-sm">
      <ul className="flex gap-1 overflow-x-auto">
        {items.map(({ id, label, count }) => (
          <li key={id} className="shrink-0">
            <a
              href={`#${id}`}
              className="focus-ring flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-[0.8125rem] font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground md:min-h-8"
            >
              {label}
              {count !== undefined && count > 0 && <span className="text-xs tabular-nums">{count}</span>}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
