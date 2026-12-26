import { Badge } from "@/components/ui/badge";
import { TASK_STATUS_LABELS, type TaskStatus } from "../labels";

const TONES = {
  open: "neutral",
  in_progress: "success",
  blocked: "warning",
  done: "success",
  cancelled: "neutral",
} as const;

export function TaskBadge({ status }: { status: TaskStatus }) {
  return <Badge variant={TONES[status]}>{TASK_STATUS_LABELS[status]}</Badge>;
}
