import Link from "next/link";
import { cn } from "@/lib/utils";

/** Key figures on one surface, divided by lines. Two to four `Metric`s. */
export function MetricStrip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "surface grid grid-cols-2 gap-px overflow-clip bg-border md:grid-flow-col md:grid-cols-none md:auto-cols-fr",
        className,
      )}
    >
      {children}
    </div>
  );
}

type Props = {
  label: string;
  value: React.ReactNode;
  /** What is counted, in a few words. */
  note: React.ReactNode;
  /** Set it only while the figure needs action, so a calm day looks calm. */
  tone?: "neutral" | "warning" | "danger";
  /** Opens the records behind the figure. */
  href?: string;
};

const TONES = { neutral: "", warning: "text-warning", danger: "text-destructive" };

export function Metric({ label, value, note, tone = "neutral", href }: Props) {
  return (
    <div className={cn("group relative bg-card px-4 py-4 md:px-5", href && "transition-colors hover:bg-muted")}>
      <p className="font-medium">
        {href ? (
          <Link
            href={href}
            className="underline-offset-4 outline-none group-hover:underline group-hover:decoration-border-strong after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
          >
            {label}
          </Link>
        ) : (
          label
        )}
      </p>
      <p className={cn("mt-2 text-[1.75rem] leading-8 font-semibold tracking-[-0.02em] tabular-nums", TONES[tone])}>
        {value}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}
