import { PageHeader } from "@/components/page-header";
import { Skeleton, SkeletonRows } from "@/components/states";

export default function Loading() {
  return (
    <div aria-busy="true">
      <PageHeader back={{ href: "/customers", label: "Customers" }} title="Customer" description="Loading…" />
      <Skeleton className="mb-6 h-8 w-80 max-w-full" />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="surface">
          <SkeletonRows rows={5} />
        </div>
        <div className="surface">
          <SkeletonRows rows={3} />
        </div>
      </div>
    </div>
  );
}
