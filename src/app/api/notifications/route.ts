import { getMember } from "@/modules/identity/session";
import { countUnread } from "@/modules/notifications/queries";

/** The number of unread messages, for the link in the top bar. */
export async function GET() {
  if (!(await getMember())) return Response.json({ error: "Not allowed" }, { status: 403 });
  return Response.json({ unread: await countUnread() }, { headers: { "Cache-Control": "no-store" } });
}
