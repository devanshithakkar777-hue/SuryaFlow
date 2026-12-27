import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ReasonLine } from "../attention";

/** `inline` lets the text run on beside its label, for narrow columns. */
export function ReasonList({ reasons, inline = false }: { reasons: ReasonLine[]; inline?: boolean }) {
  return (
    <ul className="space-y-1.5">
      {reasons.map((reason) => (
        <li
          key={`${reason.label}-${reason.text}`}
          className={cn(!inline && "grid items-baseline gap-x-3 gap-y-0.5 sm:grid-cols-[9rem_minmax(0,1fr)]")}
        >
          <Badge variant={reason.tone} className={inline ? "mr-2" : "justify-self-start"}>
            {reason.label}
          </Badge>
          <span className="min-w-0">{reason.text}</span>
        </li>
      ))}
    </ul>
  );
}
