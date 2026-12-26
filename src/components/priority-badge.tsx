import { ChevronDown, ChevronsUp, ChevronUp, Equal } from "lucide-react";
import { cn } from "@/lib/utils";

const LEVELS = {
  urgent: { label: "Urgent", icon: ChevronsUp, className: "font-medium text-destructive" },
  high: { label: "High", icon: ChevronUp, className: "font-medium text-warning" },
  normal: { label: "Normal", icon: Equal, className: "text-muted-foreground" },
  low: { label: "Low", icon: ChevronDown, className: "text-muted-foreground" },
} as const;

export type PriorityLevel = keyof typeof LEVELS;

/** How soon something needs doing. Plain text with a direction, so it does not compete with the status. */
export function PriorityBadge({ level, className }: { level: PriorityLevel; className?: string }) {
  const { label, icon: Icon, className: tone } = LEVELS[level];
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs whitespace-nowrap", tone, className)}>
      <Icon className="size-3.5" aria-hidden />
      <span className="sr-only">Priority: </span>
      {label}
    </span>
  );
}
