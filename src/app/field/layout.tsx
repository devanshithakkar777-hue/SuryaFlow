import { AppShell } from "@/components/shell/app-shell";
import { requireMember } from "@/modules/identity/session";

export default async function FieldLayout({ children }: { children: React.ReactNode }) {
  const member = await requireMember(["field"]);
  return <AppShell member={member}>{children}</AppShell>;
}
