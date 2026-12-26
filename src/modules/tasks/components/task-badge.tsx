import { Badge } from "@/components/ui/badge";
import { TASK_STATUS_LABELS, type TaskStatus } from "../labels";

export function TaskBadge({ status }: { status: TaskStatus }) {
  return <Badge variant={status === "blocked" ? "warning" : "neutral"}>{TASK_STATUS_LABELS[status]}</Badge>;
}
