import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createFileLink } from "@/modules/document-intelligence/queries";
import { getMember } from "@/modules/identity/session";

const refuse = (status: number, error: string) => Response.json({ error }, { status });

/** Opens one file of a task. Row-level security decides whether this person may see it. */
export async function GET(_request: Request, { params }: RouteContext<"/api/tasks/files/[documentId]">) {
  if (!(await getMember())) return refuse(401, "Sign in again to open this file.");
  const { documentId } = await params;
  if (!z.uuid().safeParse(documentId).success) return refuse(404, "File not found.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("documents")
    .select("storage_path")
    .is("file_removal_at", null)
    .eq("id", documentId)
    .not("task_id", "is", null)
    .maybeSingle();
  if (error) {
    console.error("Open file failed", error.code, error.message);
    return refuse(500, "The file could not be opened. Try again.");
  }
  if (!data) return refuse(404, "File not found.");
  const link = await createFileLink(data.storage_path);
  if (!link) return refuse(502, "The file could not be opened. Try again.");
  return new Response(null, { status: 302, headers: { Location: link, "Cache-Control": "no-store" } });
}
