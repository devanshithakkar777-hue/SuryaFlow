import { cn } from "@/lib/utils";

/** First and last initials. The name is always written beside it, so this is decoration. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const words = name.trim().split(/\s+/);
  const initials = [words[0], words.length > 1 ? words[words.length - 1] : ""].map((word) => word.charAt(0)).join("");
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground uppercase",
        className,
      )}
    >
      {initials}
    </span>
  );
}
