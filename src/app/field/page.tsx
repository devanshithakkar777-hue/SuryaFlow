import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/states";
import { formatDate, todayInIndia } from "@/lib/format";
import { requireMember } from "@/modules/identity/session";
import { listMyOpenTasks } from "@/modules/tasks/queries";

export const metadata: Metadata = { title: "My tasks" };

export default async function FieldPage() {
  const member = await requireMember(["field"]);
  const tasks = await listMyOpenTasks(member.id);
  const today = todayInIndia();
  return (
    <>
      <PageHeader title="My tasks" description={formatDate(today)} />
      {tasks.length === 0 ? (
        <div className="rounded-md border bg-card">
          <EmptyState title="No open tasks">New tasks appear here when the office assigns them to you.</EmptyState>
        </div>
      ) : (
        <ul className="divide-y rounded-md border bg-card">
          {tasks.map((task) => (
            <li key={task.id} className="space-y-1 p-4">
              <p className="font-medium">{task.title}</p>
              {task.instructions && <p className="text-muted-foreground">{task.instructions}</p>}
              <p className={task.due_on && task.due_on < today ? "text-destructive" : "text-muted-foreground"}>
                {!task.due_on
                  ? "No due date"
                  : `${task.due_on < today ? "Overdue, was due" : "Due"} ${formatDate(task.due_on)}`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
