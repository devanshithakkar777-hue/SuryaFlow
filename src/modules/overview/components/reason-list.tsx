import { Badge } from "@/components/ui/badge";
import type { ReasonLine } from "../attention";

export function ReasonList({ reasons }: { reasons: ReasonLine[] }) {
  return (
    <ul className="space-y-1">
      {reasons.map((reason) => (
        <li
          key={`${reason.label}-${reason.text}`}
          className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-baseline gap-x-2"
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
