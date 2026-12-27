import { PageHeader } from "@/components/page-header";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { SettingsTabs } from "./settings-tabs";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const member = await requireMember(OFFICE_ROLES);
  const tabs = [
    { href: "/settings/company", label: "Company" },
    ...(member.role === "owner"
      ? [{ href: "/settings/team", label: "Team" }, { href: "/settings/contact", label: "Customer contact" }]
      : []),
    { href: "/settings/scheme", label: "Scheme reference" },
    { href: "/settings/monitoring", label: "Monitoring" },
    { href: "/settings/checklists", label: "Checklists" },
    { href: "/settings/ai", label: "AI" },
    { href: "/settings/account", label: "Your account" },
  ];
  return (
    <>
      <PageHeader title="Settings" />
      <SettingsTabs tabs={tabs} />
      {children}
    </>
  );
}
