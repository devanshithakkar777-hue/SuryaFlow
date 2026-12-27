import { DetailLoading } from "@/components/detail-loading";

export default function Loading() {
  return <DetailLoading title="Log contact" back={{ href: "/communications/contacts", label: "Contact from customers" }} />;
}
