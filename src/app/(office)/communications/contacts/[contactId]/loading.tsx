import { DetailLoading } from "@/components/detail-loading";

export default function Loading() {
  return <DetailLoading title="Contact from a customer" back={{ href: "/communications/contacts", label: "Contact from customers" }} />;
}
