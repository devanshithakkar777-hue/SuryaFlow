import type { Metadata } from "next";
import { AccountPanel } from "@/components/account-panel";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Your account" };

export default async function AccountPage() {
  const member = await requireMember();
  return <AccountPanel email={member.email} />;
}
