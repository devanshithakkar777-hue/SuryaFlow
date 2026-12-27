import { Inbox, TriangleAlert } from "lucide-react";
import { MetricStrip } from "@/components/metric-strip";
import { cn } from "@/lib/utils";

type EmptyProps = {
  title: string;
  children?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  action?: React.ReactNode;
};

/** Nothing to show, and that is fine. Say what will appear here and when. */
export function EmptyState({ title, children, icon: Icon = Inbox, action }: EmptyProps) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="mb-4 flex size-11 items-center justify-center rounded-xl border bg-muted text-muted-foreground">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="font-medium">{title}</p>
      {children && <p className="mt-1 max-w-sm text-pretty text-muted-foreground">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Something failed. Say what is affected and offer the way forward as `action`. */
export function ErrorState({
  title,
  children,
  reference,
  action,
}: {
  title: string;
  children: React.ReactNode;
  reference?: string;
  action?: React.ReactNode;
}) {
  return (
    <div role="alert" className="surface mx-auto mt-6 flex max-w-xl gap-4 p-6 md:mt-12">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-destructive-surface text-destructive">
        <TriangleAlert className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 space-y-3">
        <div className="space-y-1">
          <p className="text-base font-semibold">{title}</p>
          <p className="text-muted-foreground">{children}</p>
        </div>
        {reference && <p className="font-mono text-xs text-muted-foreground">Reference {reference}</p>}
        {action}
      </div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("rounded-md bg-secondary/80 motion-safe:animate-pulse", className)} />;
}

/** Placeholder rows the same height as a real list, so the page does not jump. */
export function SkeletonRows({ rows }: { rows: number }) {
  return (
    <div className="divide-y">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-5 py-3.5">
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="hidden h-3.5 w-1/5 md:block" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Placeholder for a MetricStrip. */
export function SkeletonMetrics({ count = 4 }: { count?: number }) {
  return (
    <MetricStrip>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="space-y-3 bg-card px-5 py-4">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-7 w-14" />
          <Skeleton className="h-3 w-24" />
        </div>
      ))}
    </MetricStrip>
  );
}

/** Placeholder for a titled surface, for pages that are not lists. */
export function SkeletonSection({ rows = 3 }: { rows?: number }) {
  return (
    <div className="surface">
      <div className="flex items-center justify-between border-b px-5 py-4">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3 w-20" />
      </div>
      <SkeletonRows rows={rows} />
    </div>
  );
}

/** One part of a page could not be loaded while the rest works. */
export function SectionFailed() {
  return (
    <p role="alert" className="flex items-center gap-2.5 px-5 py-6 text-muted-foreground">
      <TriangleAlert className="size-4 shrink-0 text-destructive" aria-hidden />
      This part could not be loaded. Reload the page to try again.
    </p>
  );
}
