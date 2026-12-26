import { cn } from "@/lib/utils";

export type TimelineTone = "neutral" | "accent" | "success" | "warning" | "danger" | "info" | "ai";

const TONES: Record<TimelineTone, string> = {
  neutral: "text-muted-foreground",
  accent: "text-primary",
  success: "text-success",
  warning: "text-warning",
  danger: "text-destructive",
  info: "text-info",
  ai: "text-ai",
};

/** Events in time order, joined by a line. Put `TimelineItem`s inside. */
export function ActivityTimeline({ children }: { children: React.ReactNode }) {
  return <ol className="px-5 py-4">{children}</ol>;
}

export function TimelineItem({
  icon: Icon,
  tone = "neutral",
  meta,
  children,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  tone?: TimelineTone;
  /** When, and where it belongs. */
  meta: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <li className="relative flex gap-3 pb-4 before:absolute before:top-7 before:bottom-0 before:left-3 before:w-px before:bg-border last:pb-0 last:before:hidden">
      <span
        className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border bg-card", TONES[tone])}
      >
        <Icon className="size-3" aria-hidden />
      </span>
      <div className="min-w-0 pt-0.5">
        <div className="break-words">{children}</div>
        <div className="mt-0.5 text-xs text-muted-foreground">{meta}</div>
      </div>
    </li>
  );
}
