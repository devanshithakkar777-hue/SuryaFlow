import { ChevronRight, History } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatReference } from "@/lib/format";
import { requireMember } from "@/modules/identity/session";
import { labelOf, OUTCOME_LABELS, REVIEW_LABELS } from "@/modules/tasks/labels";
import { listMyFinishedTasks } from "@/modules/tasks/queries";

export const metadata: Metadata = { title: "Finished work" };

export default async function FieldHistoryPage() {
  const member = await requireMember(["field"]);
  const tasks = await listMyFinishedTasks(member.id);
  return (
    <>
      <PageHeader back={{ href: "/field", label: "My tasks" }} title="Finished work" description="Your latest 50 tasks" />
      <div className="surface overflow-clip">
        {tasks.length === 0 ? (
          <EmptyState icon={History} title="Nothing finished yet">
            Tasks you finish are kept here, with what the office said about them.
          </EmptyState>
        ) : (
          <ul className="divide-y">
            {tasks.map((task) => (
              <li key={task.id}>
                <Link href={`/field/tasks/${task.id}`} className="flex items-center gap-3 px-4 py-3.5 transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="block font-medium">{task.title}</span>
                    <span className="block text-xs text-muted-foreground">
                      {task.site && `${formatReference(task.site.reference_no)}, ${task.site.site_city}, `}
                      done {formatDate(task.completed_at!)}
                    </span>
                    {task.outcome === "follow_up" && (
                      <span className="block text-xs">{labelOf(OUTCOME_LABELS, task.outcome)}</span>
                    )}
                    {task.review && (
                      <Badge variant={task.review === "accepted" ? "success" : "warning"}>
                        {labelOf(REVIEW_LABELS, task.review)}
                      </Badge>
                    )}
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
