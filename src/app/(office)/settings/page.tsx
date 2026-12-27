import { redirect } from "next/navigation";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export default async function SettingsPage() {
  await requireMember(OFFICE_ROLES);
  redirect("/settings/company");
}
