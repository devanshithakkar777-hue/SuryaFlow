import { revalidatePath } from "next/cache";
import { z } from "zod";
import { describeRefusal } from "@/modules/ai-history/refusal";
import { describeExtractionError } from "@/modules/document-intelligence/model";
import { runExtraction } from "@/modules/document-intelligence/service";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { getMember } from "@/modules/identity/session";

const refuse = (status: number, error: string) => Response.json({ error }, { status });

/** Reads one uploaded document with AI. Answers when the result is saved, within about a minute. */
export async function POST(_request: Request, { params }: RouteContext<"/api/documents/[documentId]/extract">) {
  const member = await getMember();
  if (!member || !OFFICE_ROLES.includes(member.role)) return refuse(403, "Only office members can do this.");
  const id = z.uuid().safeParse((await params).documentId);
  if (!id.success) return refuse(404, "Document not found.");

  const result = await runExtraction(id.data, member.id);
  revalidatePath("/", "layout");
  switch (result.status) {
    case "done":
      return Response.json({ status: "done" });
    case "failed":
      return refuse(502, describeExtractionError(result.code));
    case "already_running":
      return refuse(409, "This document is already being read.");
    case "just_read":
      return refuse(409, "This document was read a moment ago. Check the values below.");
    case "refused":
      return refuse(429, describeRefusal(result.refusal, "You can type the values by hand."));
    case "not_found":
      return refuse(404, "This document can no longer be read. Reload the page.");
  }
}
