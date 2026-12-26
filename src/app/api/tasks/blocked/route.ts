import { OFFICE_ROLES } from "@/modules/identity/roles";
import { getMember } from "@/modules/identity/session";
import { getBlockedTasks } from "@/modules/tasks/queries";

/** Blocked tasks for the alert that every office page shows. */
export async function GET() {
  const member = await getMember();
  if (!member || !OFFICE_ROLES.includes(member.role)) return Response.json({ error: "Not allowed" }, { status: 403 });
  return Response.json(await getBlockedTasks(), { headers: { "Cache-Control": "no-store" } });
}
