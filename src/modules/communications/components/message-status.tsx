import { Badge } from "@/components/ui/badge";
import { MESSAGE_STATUS_LABELS, type MessageStatus as Status } from "../labels";

const TONES = { reviewed: "neutral", copied: "warning", recorded_sent: "success" } as const;

export function MessageStatus({ status }: { status: Status }) {
  return <Badge variant={TONES[status]}>{MESSAGE_STATUS_LABELS[status]}</Badge>;
}
