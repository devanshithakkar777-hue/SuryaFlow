import Link from "next/link";
import { cn } from "@/lib/utils";

/** An entry in the top bar that opens a list, with the number waiting in it. */
export function HeaderLink({
  href,
  label,
  count,
  icon: Icon,
  urgent = false,
}: {
  href: string;
  /** Says what is counted, such as "Items waiting for you". */
  label: string;
  count: number;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  urgent?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-label={`${label}: ${count}`}
      title={label}
      className="focus-ring relative flex size-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground md:size-9"
    >
      <Icon className="size-[1.125rem]" aria-hidden />
      {count > 0 && (
        <span
          className={cn(
            "absolute top-0.5 right-0.5 min-w-4 rounded-full px-1 text-center text-[0.625rem] leading-4 font-semibold tabular-nums ring-2 ring-card",
            urgent ? "bg-destructive text-destructive-foreground" : "bg-primary text-primary-foreground",
          )}
          aria-hidden
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
