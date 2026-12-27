import { Bell, ChevronRight, ClipboardCheck, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/states";
import { formatDate, todayInIndia } from "@/lib/format";
import { groupWork } from "@/modules/field/work-list";
import { requireMember } from "@/modules/identity/session";
import { countUnread } from "@/modules/notifications/queries";
import { TaskFacts } from "@/modules/tasks/components/task-facts";
import { listMyFieldTasks } from "@/modules/tasks/queries";

export const metadata: Metadata = { title: "My tasks" };

export default async function FieldPage() {
  const member = await requireMember(["field"]);
  const [tasks, unread] = await Promise.all([listMyFieldTasks(member.id), countUnread()]);
  const today = todayInIndia();
  const sections = groupWork(tasks, today);
  return (
    <>
      <PageHeader title="My tasks" description={`${formatDate(today)}, ${tasks.length} open`} />
      <div className="space-y-6">
        {unread > 0 && (
          <Link
            href="/field/updates"
            className="surface focus-ring flex min-h-12 items-center gap-3 border-primary/40 px-4 font-medium"
          >
            <Bell className="size-4 shrink-0 text-primary" aria-hidden />
            <span className="flex-1">
              {unread} new {unread === 1 ? "update" : "updates"} from the office
            </span>
            <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
          </Link>
        )}
        {sections.length === 0 && (
          <div className="surface">
            <EmptyState icon={ClipboardCheck} title="No open tasks">
              New tasks appear here when the office assigns them to you.
            </EmptyState>
          </div>
        )}
        {sections.map((section) => (
          <section key={section.key} aria-labelledby={section.key}>
            <h2 id={section.key} className={`mb-2 ${section.key === "overdue" ? "text-destructive" : ""}`}>
              {section.title} <span className="font-normal text-muted-foreground">({section.tasks.length})</span>
            </h2>
            <ul className="space-y-3">
              {section.tasks.map((task) => (
                <li key={task.id}>
                  <Link
                    href={`/field/tasks/${task.id}`}
                    className="surface focus-ring flex items-center gap-3 p-4 transition-colors hover:border-border-strong active:bg-muted"
                  >
                    <span className="min-w-0 flex-1 space-y-1.5">
                      <span className="block text-base leading-6 font-semibold">{task.title}</span>
                      <span className="flex items-center gap-1.5">
                        <MapPin className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                        {task.site.customer_name}, {task.site.site_city}
                      </span>
                      <TaskFacts task={task} today={today} />
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <Link
          href="/field/updates?show=all"
          className="surface focus-ring flex min-h-12 items-center justify-between px-4 font-medium text-primary"
        >
          All updates
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
        </Link>
        <Link
          href="/field/history"
          className="surface focus-ring flex min-h-12 items-center justify-between px-4 font-medium text-primary"
        >
          Finished work
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
        </Link>
      </div>
    </>
  );
}
