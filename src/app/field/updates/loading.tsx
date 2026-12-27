import { PageHeader } from "@/components/page-header";
import { SkeletonSection } from "@/components/states";

export default function Loading() {
  return (
    <div aria-busy="true">
      <PageHeader title="Updates from the office" description="Loading…" back={{ href: "/field", label: "My tasks" }} />
      <div className="space-y-5">
        <SkeletonSection rows={6} />
      </div>
    </div>
  );
}
