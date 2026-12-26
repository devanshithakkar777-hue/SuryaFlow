import { Badge } from "@/components/ui/badge";
import type { ReasonLine } from "../attention";

export function ReasonList({ reasons }: { reasons: ReasonLine[] }) {
  return (
    <ul className="space-y-1.5">
      {reasons.map((reason) => (
        <li
          key={`${reason.label}-${reason.text}`}
          className="grid items-baseline gap-x-3 gap-y-0.5 sm:grid-cols-[9rem_minmax(0,1fr)]"
        >
          <Badge variant={reason.tone} className="justify-self-start">
            {reason.label}
          </Badge>
          <span className="min-w-0">{reason.text}</span>
        </li>
      ))}
    </ul>
  );
}
