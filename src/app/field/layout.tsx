import { DatabaseGate } from "@/components/database-gate";
import { FieldShell } from "@/components/shell/field-shell";
import { requireMember } from "@/modules/identity/session";

export default async function FieldLayout({ children }: { children: React.ReactNode }) {
  const member = await requireMember(["field"]);
  return (
    <FieldShell member={member}>
      <DatabaseGate>{children}</DatabaseGate>
    </FieldShell>
  );
}
