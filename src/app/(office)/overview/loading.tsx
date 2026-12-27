import { PageHeader } from "@/components/page-header";
import { Skeleton, SkeletonMetrics, SkeletonRows } from "@/components/states";

export default function OverviewLoading() {
  return (
    <div aria-busy="true">
      <PageHeader title="Overview" description="Loading…" />
      <div className="space-y-6">
        <Skeleton className="h-8 w-52" />
        <SkeletonMetrics />
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="surface">
            <SkeletonRows rows={6} />
          </div>
          <div className="surface">
            <SkeletonRows rows={6} />
          </div>
        </div>
      </div>
    </div>
  );
}
