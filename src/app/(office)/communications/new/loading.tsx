import { DetailLoading } from "@/components/detail-loading";

export default function Loading() {
  return <DetailLoading title="Write a message" back={{ href: "/communications", label: "Messages" }} />;
}
