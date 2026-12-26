import { CalendarClock, CalendarDays } from "lucide-react";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { isUnfinished, type TaskStatus } from "../labels";

export function DueDate({ dueOn, status, today }: { dueOn: string | null; status: TaskStatus; today: string }) {
  if (!dueOn) return <span className="text-muted-foreground">No due date</span>;
  const overdue = isUnfinished(status) && dueOn < today;
  const Icon = overdue ? CalendarClock : CalendarDays;
  return (
    <span
      className={cn("inline-flex items-center gap-1.5", overdue ? "font-medium text-destructive" : "text-muted-foreground")}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {overdue ? "Overdue, was due" : "Due"} {formatDate(dueOn)}
    </span>
  );
}
