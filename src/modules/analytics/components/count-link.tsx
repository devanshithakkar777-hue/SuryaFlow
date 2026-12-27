import Link from "next/link";
import { cn } from "@/lib/utils";

/** A count that opens its records. Zero has nothing to open, so it is plain text. */
export function CountLink({ value, href, label, className }: { value: number; href?: string; label: string; className?: string }) {
  if (value === 0 || !href) return <span className={cn("tabular-nums", className)}>{value}</span>;
  return (
    <Link href={href} prefetch={false} className={cn("link inline-flex min-h-6 items-center tabular-nums", className)}>
      {value}
      <span className="sr-only"> {label}, open the records</span>
    </Link>
  );
}
