import { PageHeader } from "@/components/page-header";
import { Skeleton, SkeletonSection } from "@/components/states";

export default function Loading() {
  return (
    <div aria-busy="true">
      <PageHeader title="Documents" description="Loading…" />
      <div className="mb-6 flex gap-2.5">
        <Skeleton className="h-14 w-44" />
        <Skeleton className="h-14 w-44" />
        <Skeleton className="hidden h-14 w-44 sm:block" />
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="surface p-4">
          <Skeleton className="h-[60vh] w-full" />
        </div>
        <SkeletonSection rows={5} />
      </div>
    </div>
  );
}
