import { Badge } from "@/components/ui/badge";
import { STATUS_LABELS, type ApplicationStatus } from "../labels";

const TONES = {
  open: "neutral",
  on_hold: "warning",
  completed: "neutral",
  withdrawn: "neutral",
  closed_by_authority: "danger",
} as const;

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return <Badge variant={TONES[status]}>{STATUS_LABELS[status]}</Badge>;
}
