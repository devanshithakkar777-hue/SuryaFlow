import { PageHeader } from "@/components/page-header";
import { Skeleton, SkeletonMetrics, SkeletonRows } from "@/components/states";

export default function Loading() {
  return (
    <div aria-busy="true">
      <PageHeader title="Tasks" description="Loading…" />
      <div className="mb-6">
        <SkeletonMetrics />
      </div>
      <div className="surface">
        <div className="space-y-4 border-b px-5 py-4">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-9 w-full" />
        </div>
        <SkeletonRows rows={8} />
      </div>
    </div>
  );
}
