import { SkeletonSection } from "@/components/states";

export default function Loading() {
  return (
    <div className="space-y-6">
      <SkeletonSection />
      <SkeletonSection />
    </div>
  );
}
