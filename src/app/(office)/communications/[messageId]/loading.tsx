import { DetailLoading } from "@/components/detail-loading";

export default function Loading() {
  return <DetailLoading title="Message" back={{ href: "/communications", label: "Messages" }} />;
}
