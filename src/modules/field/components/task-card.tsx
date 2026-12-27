import { ChevronRight, MapPin } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TaskFacts } from "@/modules/tasks/components/task-facts";
import type { listMyFieldTasks } from "@/modules/tasks/queries";
import { SiteActions } from "./site-actions";

type FieldTask = Awaited<ReturnType<typeof listMyFieldTasks>>[number];

/** The task to do first: where it is, how to get there, and one button to open it. */
export function NextTaskCard({ task, today }: { task: FieldTask; today: string }) {
  const { site } = task;
  const address = `${site.site_address}, ${site.site_city} ${site.site_pincode}`;
  const href = `/field/tasks/${task.id}`;
  return (
    <div className="surface space-y-4 border-primary/50 p-4 shadow-raised">
      <div className="space-y-1.5">
        <p className="eyebrow">Do this first</p>
        <Link href={href} className="focus-ring flex min-h-11 items-center rounded-sm text-lg leading-6 font-semibold">
          {task.title}
        </Link>
        <TaskFacts task={task} today={today} />
      </div>
      <div>
        <p className="font-medium">{site.customer_name}</p>
        <p className="break-words text-muted-foreground">{address}</p>
      </div>
      <SiteActions phone={site.customer_phone} address={address} />
      <Button asChild className="h-12 w-full text-base">
        <Link href={href}>{task.status === "in_progress" ? "Continue work" : "Open task"}</Link>
      </Button>
    </div>
  );
}

export function TaskCard({ task, today }: { task: FieldTask; today: string }) {
  return (
    <Link
      href={`/field/tasks/${task.id}`}
      className="surface focus-ring flex items-center gap-3 p-4 transition-colors hover:border-border-strong active:bg-muted"
    >
      <span className="min-w-0 flex-1 space-y-1.5">
        <span className="block text-base leading-6 font-semibold break-words">{task.title}</span>
        <span className="flex items-center gap-1.5">
          <MapPin className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 break-words">
            {task.site.customer_name}, {task.site.site_city}
          </span>
        </span>
        <TaskFacts task={task} today={today} />
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}
