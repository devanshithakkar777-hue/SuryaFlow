import { PageHeader } from "@/components/page-header";
import { Skeleton, SkeletonRows } from "@/components/states";

export default function OverviewLoading() {
  return (
    <div aria-busy="true">
      <PageHeader title="Overview" description="Loading…" />
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border bg-border lg:grid-cols-4">
          {["a", "b", "c", "d"].map((key) => (
            <div key={key} className="space-y-2 bg-card px-4 py-3.5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-7 w-10" />
              <Skeleton className="h-3 w-32" />
            </div>
          ))}
        </div>
        <div className="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="rounded-md border bg-card">
            <SkeletonRows rows={6} />
          </div>
          <div className="rounded-md border bg-card">
            <SkeletonRows rows={6} />
          </div>
        </div>
      </div>
    </div>
  );
}
