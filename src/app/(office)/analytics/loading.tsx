import { PageHeader } from "@/components/page-header";
import { SkeletonMetrics, SkeletonSection } from "@/components/states";

export default function Loading() {
  return (
    <div aria-busy="true">
      <PageHeader title="Analytics" description="Counting your records…" />
      <div className="space-y-6">
        <SkeletonMetrics />
        <SkeletonSection rows={4} />
        <SkeletonSection rows={6} />
      </div>
    </div>
  );
}
