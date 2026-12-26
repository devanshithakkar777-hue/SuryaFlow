import { cn } from "@/lib/utils";

/** Nothing to show, and that is fine. Say what will appear here and when. */
export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="px-4 py-8 text-center">
      <p className="font-medium">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-md text-muted-foreground">{children}</p>}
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
    <div role="alert" className="max-w-xl space-y-3 rounded-md border border-destructive/40 bg-card p-4">
      <p className="font-semibold text-destructive">{title}</p>
      <p>{children}</p>
      {reference && <p className="font-mono text-xs text-muted-foreground">Reference {reference}</p>}
      {action}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("rounded-sm bg-secondary motion-safe:animate-pulse", className)} />;
}

/** Placeholder rows the same height as a real list, so the page does not jump. */
export function SkeletonRows({ rows }: { rows: number }) {
  return (
    <div className="divide-y">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-4 py-3.5">
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ))}
    </div>
  );
}
