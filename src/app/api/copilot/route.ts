import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { claimAiUse } from "@/modules/ai-history/limits";
import { describeRefusal } from "@/modules/ai-history/refusal";
import { answerQuestion, type ModelCall } from "@/modules/copilot/answer";
import { loadCustomerDraft } from "@/modules/copilot/customer-draft";
import { createGeminiTextModel } from "@/modules/copilot/gemini";
import { recordCalls } from "@/modules/copilot/history";
import { copilotRequestSchema } from "@/modules/copilot/schemas";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { getMember } from "@/modules/identity/session";

const refuse = (status: number, error: string) => Response.json({ error }, { status });

/** Answers one operational question from the member's own records. Changes nothing. */
export async function POST(request: Request) {
  const member = await getMember();
  if (!member || !OFFICE_ROLES.includes(member.role)) return refuse(403, "Only office members can do this.");
  const input = copilotRequestSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return refuse(400, input.error.issues[0]?.message ?? "Type a question.");
  const refusal = await claimAiUse(member.id, "question");
  // Too many at once is refused. Without AI for any other reason, the records can still answer.
  if (refusal === "too_fast") return refuse(429, describeRefusal(refusal, "Until then, use the lists and filters."));

  const startedAt = performance.now();
  const calls: ModelCall[] = [];
  try {
    const client = await createClient();
    const answer = await answerQuestion(
      {
        client,
        member,
        loadDraft: loadCustomerDraft,
        model: createGeminiTextModel(process.env.GEMINI_API_KEY, process.env.GEMINI_MODEL || undefined),
        aiPause: refusal,
        onModelCall: (call) => calls.push(call),
      },
      input.data,
    );
    // After the answer is sent, so nobody waits for it. A failure here must not lose the answer.
    after(() =>
      recordCalls(client, member.id, calls).catch((error: unknown) => console.error("Copilot calls not recorded", error)),
    );
    // Never the question or the answer: both can name a customer.
    const intent = answer.status === "answered" ? answer.intent : null;
    console.info("Copilot", JSON.stringify({ status: answer.status, intent, ms: Math.round(performance.now() - startedAt) }));
    return Response.json(answer);
  } catch (error) {
    console.error("Copilot failed", error);
    return refuse(500, "Your records could not be read. Try again.");
  }
}
