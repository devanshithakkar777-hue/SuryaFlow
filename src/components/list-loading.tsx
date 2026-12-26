import { PageHeader } from "./page-header";
import { SkeletonRows } from "./states";

export function ListLoading({ title }: { title: string }) {
  return (
    <div aria-busy="true">
      <PageHeader title={title} description="Loading…" />
      <div className="rounded-md border bg-card">
        <SkeletonRows rows={8} />
      </div>
    </div>
  );
}
