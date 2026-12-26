import { PageHeader } from "./page-header";
import { Skeleton, SkeletonRows } from "./states";

export function ListLoading({ title }: { title: string }) {
  return (
    <div aria-busy="true">
      <PageHeader title={title} description="Loading…" />
      <div className="surface">
        <div className="flex gap-3 border-b px-5 py-4">
          <Skeleton className="h-9 flex-1" />
          <Skeleton className="h-9 w-24" />
        </div>
        <SkeletonRows rows={8} />
      </div>
    </div>
  );
}
