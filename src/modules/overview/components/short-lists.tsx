import { CalendarCheck2, ChevronRight, FileCheck } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";
import type { ReviewItem, UpcomingTask } from "../queries";

function Row({
  href,
  title,
  meta,
  aside,
}: {
  href: string;
  title: string;
  meta: React.ReactNode;
  aside?: React.ReactNode;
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
        {aside}
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

export function UpcomingTasks({ tasks, today }: { tasks: UpcomingTask[]; today: string }) {
  if (tasks.length === 0) {
    return (
      <EmptyState icon={CalendarCheck2} title="Nothing planned in the next 7 days">
        Tasks appear here as their due date or planned visit comes closer.
      </EmptyState>
    );
  }
  return (
    <ul className="divide-y">
      {tasks.map((task) => (
        <Row
          key={task.id}
          href={`/applications/${task.applicationId}#tasks`}
          title={task.title}
          meta={
            <>
              {task.visit && "Visit "}
              {task.on === today ? (task.visit ? "today" : "Today") : formatDate(task.on)}
              {task.visit?.hours && `, ${task.visit.hours}`}, {task.assignee ?? "nobody assigned"}
              <span className="block">
                {task.customerName}, {task.city} <span className="font-mono">{task.reference}</span>
              </span>
            </>
          }
          aside={task.isFieldTask && <Badge variant="info">Site work</Badge>}
        />
      ))}
    </ul>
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
