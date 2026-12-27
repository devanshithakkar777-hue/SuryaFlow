import { LinkTabs } from "@/components/link-tabs";

/** What we wrote to customers, and what they told us. */
export function CommunicationTabs({ current }: { current: "messages" | "contacts" }) {
  return (
    <div className="mb-4 flex">
      <LinkTabs
        label="Messages and contact"
        tabs={[
          { label: "To customers", href: "/communications", active: current === "messages" },
          { label: "From customers", href: "/communications/contacts", active: current === "contacts" },
        ]}
      />
    </div>
  );
}
