import { redirect } from "next/navigation";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export default async function SettingsPage() {
  const member = await requireMember(OFFICE_ROLES);
  redirect(member.role === "owner" ? "/settings/team" : "/settings/scheme");
}
