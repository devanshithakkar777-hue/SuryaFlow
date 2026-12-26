import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type Icon = React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
type Props = {
  label: string;
  value: React.ReactNode;
  note: React.ReactNode;
  icon: Icon;
  tone?: "neutral" | "solar" | "danger";
  /** Opens the records behind the figure. */
  href?: string;
};

const TONES = {
  neutral: "bg-accent text-accent-foreground",
  solar: "bg-solar-surface text-warning",
  danger: "bg-destructive-surface text-destructive",
};

/** One headline figure. */
export function StatCard({ label, value, note, icon: Icon, tone = "neutral", href }: Props) {
  return (
    <div
      className={cn(
        "surface group relative flex flex-col p-4 md:p-5",
        href && "transition-[border-color,box-shadow] hover:border-border-strong hover:shadow-raised",
      )}
    >
      <div className="mb-3 flex items-start justify-between md:mb-4">
        <span className={cn("flex size-9 items-center justify-center rounded-lg", TONES[tone])}>
          <Icon className="size-[1.125rem]" aria-hidden />
        </span>
        {href && (
          <ArrowUpRight
            className="size-4 text-muted-foreground opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
            aria-hidden
          />
        )}
      </div>
      <p className="order-2 mt-1 font-medium">
        {href ? (
          <Link
            href={href}
            className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {label}
          </Link>
        ) : (
          label
        )}
      </p>
      <p className="order-1 text-3xl leading-9 font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="order-3 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}
