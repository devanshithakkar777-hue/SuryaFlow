import { DatabaseGate } from "@/components/database-gate";
import { OfficeShell } from "@/components/shell/office-shell";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export default async function OfficeLayout({ children }: { children: React.ReactNode }) {
  const member = await requireMember(OFFICE_ROLES);
  return (
    <OfficeShell member={member}>
      <DatabaseGate>{children}</DatabaseGate>
    </OfficeShell>
  );
}
