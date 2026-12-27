import { Building2, Landmark, ScanText, UserRoundCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const SOURCES = {
  official: { icon: Landmark, label: "Official, recorded by staff", tone: "text-info" },
  internal: { icon: Building2, label: "Our own status", tone: "text-muted-foreground" },
  ai: { icon: ScanText, label: "Read by AI, not checked", tone: "text-ai" },
  verified: { icon: UserRoundCheck, label: "Checked by a person", tone: "text-success" },
} as const;

export type Source = keyof typeof SOURCES;

/**
 * Says where a value comes from. Put it beside the value, never instead of its status.
 * `children` replaces the words when more is known, such as "Checked by Asha on 12 Dec 2026".
 */
export function SourceTag({
  source,
  children,
  className,
}: {
  source: Source;
  children?: React.ReactNode;
  className?: string;
}) {
  const { icon: Icon, label, tone } = SOURCES[source];
  return (
    <span className={cn("inline-flex items-start gap-1.5 text-xs", tone, className)}>
      <Icon className="mt-px size-3.5 shrink-0" aria-hidden />
      <span className="min-w-0">{children ?? label}</span>
    </span>
  );
}
