import { CalendarCheck2, ChevronRight, FileCheck, History, MapPin } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/states";
import { addDays, formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { OverdueTask, RecentApplication, ReviewItem, UpcomingTask } from "../queries";

function Row({
  href,
  title,
  meta,
}: {
  href: string;
  title: string;
  meta: React.ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-3 px-5 py-3 transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-medium break-words">{title}</span>
          <span className="block text-xs text-muted-foreground">{meta}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

const dayFormat = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "Asia/Kolkata",
});

function dayLabel(date: string, today: string) {
  const day = dayFormat.format(new Date(`${date}T00:00:00+05:30`));
  if (date === today) return `Today, ${day}`;
  if (date === addDays(today, 1)) return `Tomorrow, ${day}`;
  return day;
}

function DayHeading({ children, late = false }: { children: React.ReactNode; late?: boolean }) {
  return (
    <h3 className={cn("border-b bg-muted px-5 py-1.5 text-xs font-semibold", late && "text-destructive")}>{children}</h3>
  );
}

/** What is late, then each of the next days with its tasks and visits. */
export function Agenda({ overdue, tasks, today }: { overdue: OverdueTask[]; tasks: UpcomingTask[]; today: string }) {
  if (tasks.length === 0 && overdue.length === 0) {
    return (
      <EmptyState icon={CalendarCheck2} title="Nothing planned in the next 7 days">
        Tasks appear here as their due date or planned visit comes closer.
      </EmptyState>
    );
  }
  const days = [...new Set(tasks.map((task) => task.on))];
  return (
    <div className="divide-y">
      {overdue.length > 0 && (
        <div>
          <DayHeading late>Overdue</DayHeading>
          <ul className="divide-y">
            {overdue.map((task) => (
              <Row
                key={task.id}
                href={`/tasks/${task.id}`}
                title={task.title}
                meta={
                  <>
                    Was due {formatDate(task.dueOn)}, {task.assignee ?? "nobody assigned"}
                    <span className="block">
                      {task.customerName} <span className="font-mono">{task.reference}</span>
                    </span>
                  </>
                }
              />
            ))}
          </ul>
        </div>
      )}
      {days.map((day) => (
        <div key={day}>
          <DayHeading>{dayLabel(day, today)}</DayHeading>
          <ul className="divide-y">
            {tasks
              .filter((task) => task.on === day)
              .map((task) => (
                <Row
                  key={task.id}
                  href={`/tasks/${task.id}`}
                  title={task.title}
                  meta={
                    <>
                      {(task.visit || task.isFieldTask) && (
                        <span className="mb-0.5 flex items-center gap-1.5 font-medium text-info">
                          <MapPin className="size-3.5 shrink-0" aria-hidden />
                          {task.visit ? "Visit" : "Site work"}
                          {task.visit?.hours && `, ${task.visit.hours}`}
                        </span>
                      )}
                      <span className="block">
                        {task.customerName}, {task.city} <span className="font-mono">{task.reference}</span>
                      </span>
                      {task.assignee ?? "Nobody assigned"}
                    </>
                  }
                />
              ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function ReviewQueue({ documents }: { documents: ReviewItem[] }) {
  if (documents.length === 0) {
    return (
      <EmptyState icon={FileCheck} title="Nothing to review">
        Newly uploaded documents appear here.
      </EmptyState>
    );
  }
  return (
    <ul className="divide-y">
      {documents.map((document) => (
        <Row
          key={document.id}
          href={`/applications/${document.applicationId}/documents?document=${document.id}`}
          title={document.label}
          meta={
            <>
              {document.customerName} <span className="font-mono">{document.reference}</span>, uploaded{" "}
              {formatDate(document.uploadedAt)}
            </>
          }
        />
      ))}
    </ul>
  );
}

export function RecentApplications({ applications }: { applications: RecentApplication[] }) {
  if (applications.length === 0) {
    return (
      <EmptyState icon={History} title="Nothing recorded yet">
        Applications appear here once someone records a stage, a document, a task or a note.
      </EmptyState>
    );
  }
  return (
    <ul className="divide-y">
      {applications.map((application) => (
        <Row
          key={application.id}
          href={`/applications/${application.id}`}
          title={application.customerName}
          meta={
            <>
              <span className="font-mono">{application.reference}</span>, {application.stage}. Updated{" "}
              <time dateTime={application.at}>{formatDateTime(application.at)}</time>
            </>
          }
        />
      ))}
    </ul>
  );
}
