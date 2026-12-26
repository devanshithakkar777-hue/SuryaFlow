import { PageHeader } from "@/components/page-header";
import { Skeleton, SkeletonRows } from "@/components/states";

export default function OverviewLoading() {
  return (
    <div aria-busy="true">
      <PageHeader title="Overview" description="Loading…" />
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {["a", "b", "c", "d"].map((key) => (
            <div key={key} className="surface space-y-3 p-5">
              <Skeleton className="size-9" />
              <Skeleton className="h-8 w-14" />
              <Skeleton className="h-4 w-28" />
            </div>
          ))}
        </div>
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
