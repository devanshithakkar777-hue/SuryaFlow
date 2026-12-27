import { PageHeader } from "@/components/page-header";
import { Skeleton, SkeletonSection } from "@/components/states";

export default function Loading() {
  return (
    <div aria-busy="true">
      <PageHeader title="Ask SuryaFlow" description="Loading…" />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="surface space-y-3 p-5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-3 w-2/3" />
        </div>
        <SkeletonSection rows={5} />
      </div>
    </div>
  );
}
