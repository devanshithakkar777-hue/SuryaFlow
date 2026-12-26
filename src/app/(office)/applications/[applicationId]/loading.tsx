import { PageHeader } from "@/components/page-header";
import { Skeleton, SkeletonRows } from "@/components/states";

export default function ApplicationLoading() {
  return (
    <div aria-busy="true">
      <PageHeader title="Application" description="Loading…" back={{ href: "/applications", label: "Applications" }} />
      <div className="surface mb-6 space-y-4 p-5">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-1.5 w-full" />
        <Skeleton className="h-9 w-2/3" />
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="surface">
          <SkeletonRows rows={6} />
        </div>
        <div className="surface">
          <SkeletonRows rows={4} />
        </div>
      </div>
    </div>
  );
}
