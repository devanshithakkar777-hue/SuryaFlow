import { Skeleton, SkeletonRows } from "@/components/states";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading analytics" className="space-y-6">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-24 w-full" />
      <div className="surface">
        <SkeletonRows rows={6} />
      </div>
    </div>
  );
}
