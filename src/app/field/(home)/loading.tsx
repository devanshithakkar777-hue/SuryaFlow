import { PageHeader } from "@/components/page-header";
import { SkeletonSection } from "@/components/states";

export default function Loading() {
  return (
    <div aria-busy="true">
      <PageHeader title="My tasks" description="Loading…" />
      <div className="space-y-5">
        <SkeletonSection rows={2} />
        <SkeletonSection rows={3} />
      </div>
    </div>
  );
}
