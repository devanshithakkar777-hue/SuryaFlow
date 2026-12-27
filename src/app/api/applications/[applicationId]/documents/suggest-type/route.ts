import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { claimAiUse } from "@/modules/ai-history/limits";
import { recordAiRun } from "@/modules/ai-history/record";
import { describeRefusal } from "@/modules/ai-history/refusal";
import { estimateCostUsd } from "@/modules/document-intelligence/model";
import { createTypeModel, suggestType, TYPE_PROMPT_VERSION } from "@/modules/document-intelligence/type-suggestion";
import { checkUploadedFile, MAX_BODY_BYTES } from "@/modules/document-intelligence/uploaded-file";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { getMember } from "@/modules/identity/session";

const refuse = (status: number, error: string) => Response.json({ error }, { status });
const CHOOSE = "Choose the type yourself.";

/** Suggests the type of a file that is not uploaded yet. The file is not stored, and a person chooses the type. */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/applications/[applicationId]/documents/suggest-type">,
) {
  const member = await getMember();
  if (!member || !OFFICE_ROLES.includes(member.role)) return refuse(403, "Only office members can do this.");
  const id = z.uuid().safeParse((await params).applicationId);
  if (!id.success) return refuse(404, "Application not found.");
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return refuse(413, "This file is larger than 8 MB.");
  const file = (await request.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return refuse(400, "Choose a file first.");
  const checked = await checkUploadedFile(file);
  if (!checked.ok) return refuse(checked.status, checked.error);

  // Row-level security decides whether this member may see the application.
  const supabase = await createClient();
  const { data: application } = await supabase.from("applications").select("org_id, status").eq("id", id.data).maybeSingle();
  if (!application) return refuse(404, "Application not found.");
  if (application.status !== "open" && application.status !== "on_hold") return refuse(409, "This application is closed.");
  if (!process.env.GEMINI_API_KEY) return refuse(503, `AI is not set up on this server. ${CHOOSE}`);
  const refusal = await claimAiUse(member.id, "document_type");
  if (refusal) return refuse(429, describeRefusal(refusal, CHOOSE));

  const model = createTypeModel(process.env.GEMINI_API_KEY, process.env.GEMINI_MODEL || undefined);
  const { type, ...run } = await suggestType(model, checked);
  const runId = await recordAiRun({
    orgId: application.org_id,
    feature: "document_type_suggestion",
    applicationId: id.data,
    requestedBy: member.id,
    provider: model.provider,
    model: model.model,
    promptVersion: TYPE_PROMPT_VERSION,
    ...run,
    costUsd: estimateCostUsd(model.model, run.inputTokens, run.outputTokens),
  });
  if (run.errorCode) return refuse(502, `The AI could not suggest a type. ${CHOOSE}`);
  return Response.json({ type, runId });
}
