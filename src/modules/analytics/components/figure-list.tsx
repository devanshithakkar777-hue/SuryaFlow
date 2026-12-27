import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type Figure = {
  label: string;
  value: number;
  note?: string;
  /** The records behind the figure. Not used while the figure is zero. */
  href?: string;
  /** Only while the figure needs action. */
  tone?: "warning" | "danger";
};

const TONES = { warning: "text-warning", danger: "text-destructive" };

/** Counts with the words that say what they include. A row opens its records. */
export function FigureList({ items }: { items: Figure[] }) {
  return (
    <ul className="divide-y">
      {items.map(({ label, value, note, href, tone }) => {
        const opens = value > 0 && href;
        return (
          <li
            key={label}
            className={cn("group relative flex items-center gap-4 px-5 py-2.5", opens && "transition-colors hover:bg-muted/60")}
          >
            <div className="min-w-0 flex-1">
              {opens ? (
                <Link
                  href={href}
                  prefetch={false}
                  className="underline-offset-4 outline-none group-hover:underline after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                >
                  {label}
                </Link>
              ) : (
                label
              )}
              {note && <p className="text-xs text-muted-foreground">{note}</p>}
            </div>
            <p className={cn("text-base font-semibold tabular-nums", value > 0 && tone && TONES[tone])}>{value}</p>
            <ChevronRight className={cn("size-4 text-muted-foreground", !opens && "invisible")} aria-hidden />
          </li>
        );
      })}
    </ul>
  );
}
