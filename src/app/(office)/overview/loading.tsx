import { MetricStrip } from "@/components/metric-strip";
import { PageHeader } from "@/components/page-header";
import { Skeleton, SkeletonRows } from "@/components/states";

export default function OverviewLoading() {
  return (
    <div aria-busy="true">
      <PageHeader title="Overview" description="Loading…" />
      <div className="space-y-6">
        <Skeleton className="h-8 w-52" />
        <MetricStrip>
          {["a", "b", "c", "d"].map((key) => (
            <div key={key} className="space-y-3 bg-card px-5 py-4">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-14" />
              <Skeleton className="h-3 w-24" />
            </div>
          ))}
        </MetricStrip>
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
