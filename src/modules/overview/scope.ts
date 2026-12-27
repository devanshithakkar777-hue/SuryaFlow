import type { StaffRole } from "@/modules/identity/roles";

export type View = "mine" | "company";

/** What a page of figures covers. `memberId` limits it to one person's applications and tasks. */
export type Scope = { memberId: string | null };

/** Coordinators work through their own applications. Owners and office admins look after everyone's. */
export function viewFor(role: StaffRole, requested: string): View {
  if (requested === "mine" || requested === "company") return requested;
  return role === "coordinator" ? "mine" : "company";
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** One sentence for the page heading. */
export function summarise(counts: { activeApplications: number; needAttention: number; overdueTasks: number }): string {
  if (counts.activeApplications === 0 && counts.overdueTasks === 0) return "No active applications.";
  const attention =
    counts.needAttention === 0
      ? "No application needs attention"
      : `${plural(counts.needAttention, "application needs", "applications need")} attention`;
  const overdue =
    counts.overdueTasks === 0 ? "no task is overdue" : `${plural(counts.overdueTasks, "task is", "tasks are")} overdue`;
  return `${attention} and ${overdue}.`;
}
