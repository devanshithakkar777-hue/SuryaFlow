import { Badge } from "@/components/ui/badge";
import { STATUS_LABELS, type ApplicationStatus } from "../labels";

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return <Badge variant={status === "on_hold" ? "warning" : "neutral"}>{STATUS_LABELS[status]}</Badge>;
}
