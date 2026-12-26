import { AppShell } from "@/components/shell/app-shell";
import { requireMember } from "@/modules/identity/session";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const member = await requireMember();
  return <AppShell member={member}>{children}</AppShell>;
}
