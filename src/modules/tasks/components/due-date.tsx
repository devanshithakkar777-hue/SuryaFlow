import { formatDate } from "@/lib/format";
import { isUnfinished, type TaskStatus } from "../labels";

export function DueDate({ dueOn, status, today }: { dueOn: string | null; status: TaskStatus; today: string }) {
  if (!dueOn) return <span className="text-muted-foreground">No due date</span>;
  const overdue = isUnfinished(status) && dueOn < today;
  return (
    <span className={overdue ? "text-destructive" : "text-muted-foreground"}>
      {overdue ? "Overdue, was due" : "Due"} {formatDate(dueOn)}
    </span>
  );
}
