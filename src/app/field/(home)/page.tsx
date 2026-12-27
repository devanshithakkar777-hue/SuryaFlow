import { Bell, ChevronRight, ClipboardCheck, History, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/states";
import { formatDate, todayInIndia } from "@/lib/format";
import { getContactPhone } from "@/modules/communications/queries";
import { NextTaskCard, TaskCard } from "@/modules/field/components/task-card";
import { groupWork } from "@/modules/field/work-list";
import { requireMember } from "@/modules/identity/session";
import { countUnread } from "@/modules/notifications/queries";
import { listMyFieldTasks } from "@/modules/tasks/queries";

export const metadata: Metadata = { title: "My tasks" };

const MORE =
  "flex min-h-12 items-center gap-3 px-4 font-medium transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";

export default async function FieldPage() {
  const member = await requireMember(["field"]);
  const [tasks, unread, officePhone] = await Promise.all([
    listMyFieldTasks(member.id),
    countUnread(),
    getContactPhone(),
  ]);
  const today = todayInIndia();
  const sections = groupWork(tasks, today);
  // Blocked work waits for the office, so it is never the thing to do first.
  const first = sections.find(({ key }) => key !== "blocked")?.tasks.find(({ status }) => status !== "blocked");
  const forToday = sections.find(({ key }) => key === "today")?.tasks.length ?? 0;
  return (
    <>
      <PageHeader
        title="My tasks"
        description={`${formatDate(today)}. ${forToday === 0 ? "Nothing planned for today" : `${forToday} for today`}, ${tasks.length} open`}
      />
      <div className="space-y-6">
        {unread > 0 && (
          <Link
            href="/field/updates"
            className="surface focus-ring flex min-h-12 items-center gap-3 px-4 font-medium transition-colors hover:bg-muted"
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
                  {task === first ? <NextTaskCard task={task} today={today} /> : <TaskCard task={task} today={today} />}
                </li>
              ))}
            </ul>
          </section>
        ))}
        <nav aria-label="More" className="surface divide-y overflow-clip">
          {officePhone && (
            <a href={`tel:${officePhone.replace(/[^\d+]/g, "")}`} className={MORE}>
              <Phone className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="flex-1">Call the office</span>
              <span className="font-normal text-muted-foreground tabular-nums">{officePhone}</span>
            </a>
          )}
          <Link href="/field/updates?show=all" className={MORE}>
            <Bell className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="flex-1">All updates</span>
            <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
          </Link>
          <Link href="/field/history" className={MORE}>
            <History className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="flex-1">Finished work</span>
            <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
          </Link>
        </nav>
      </div>
    </>
  );
}
