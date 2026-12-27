import { DetailLoading } from "@/components/detail-loading";

export default function Loading() {
  return <DetailLoading title="Task" back={{ href: "/tasks", label: "Tasks" }} />;
}
