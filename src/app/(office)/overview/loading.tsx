import { PageHeader } from "@/components/page-header";
import { SkeletonMetrics, SkeletonRows } from "@/components/states";

export default function OverviewLoading() {
  return (
    <div aria-busy="true">
      <PageHeader title="Overview" description="Loading…" />
      <div className="space-y-6">
        <SkeletonMetrics />
        <SkeletonMetrics count={7} />
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]">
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
