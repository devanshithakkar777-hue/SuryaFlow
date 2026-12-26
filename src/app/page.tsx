import { redirect } from "next/navigation";
import { homePathFor } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export default async function RootPage() {
  const member = await requireMember();
  redirect(homePathFor(member.role));
}
