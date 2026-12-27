import { PageHeader } from "@/components/page-header";
import { SkeletonMetrics, SkeletonSection } from "@/components/states";

export default function Loading() {
  return (
    <div aria-busy="true">
      <PageHeader title="Action centre" description="Loading…" />
      <div className="space-y-6">
        <SkeletonMetrics />
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <SkeletonSection rows={6} />
          <SkeletonSection rows={4} />
        </div>
      </div>
    </div>
  );
}
