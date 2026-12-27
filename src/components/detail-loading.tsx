import { PageHeader } from "./page-header";
import { Skeleton, SkeletonSection } from "./states";

/** Placeholder for the page of one record: a summary, the work on the left, the facts on the right. */
export function DetailLoading({ title, back }: { title: string; back: { href: string; label: string } }) {
  return (
    <div aria-busy="true">
      <PageHeader title={title} description="Loading…" back={back} />
      <div className="surface mb-6 space-y-4 p-5">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-1.5 w-full" />
        <Skeleton className="h-9 w-2/3" />
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <SkeletonSection rows={5} />
        <SkeletonSection />
      </div>
    </div>
  );
}
