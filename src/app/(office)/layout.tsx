import { AppShell } from "@/components/shell/app-shell";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export default async function OfficeLayout({ children }: { children: React.ReactNode }) {
  const member = await requireMember(OFFICE_ROLES);
  return <AppShell member={member}>{children}</AppShell>;
}
