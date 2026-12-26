import type { Metadata } from "next";
import { formatDate } from "@/lib/format";
import { requireMember } from "@/modules/identity/session";
import { listMyOpenTasks } from "@/modules/tasks/queries";

export const metadata: Metadata = { title: "My tasks" };

export default async function FieldPage() {
  const member = await requireMember(["field"]);
  const tasks = await listMyOpenTasks(member.id);
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1>My tasks</h1>
      {tasks.length === 0 ? (
        <p className="rounded-md border bg-card p-4 text-muted-foreground">No open tasks are assigned to you.</p>
      ) : (
        <ul className="divide-y rounded-md border bg-card">
          {tasks.map((task) => (
            <li key={task.id} className="space-y-1 p-4">
              <p className="font-medium">{task.title}</p>
              {task.instructions && <p className="text-muted-foreground">{task.instructions}</p>}
              <p className="text-xs text-muted-foreground">
                {task.due_on ? `Due ${formatDate(task.due_on)}` : "No due date"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
