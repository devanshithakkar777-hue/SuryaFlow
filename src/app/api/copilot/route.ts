import { createClient } from "@/lib/supabase/server";
import { answerQuestion } from "@/modules/copilot/answer";
import { loadCustomerDraft } from "@/modules/copilot/customer-draft";
import { createGeminiTextModel } from "@/modules/copilot/gemini";
import { mayAsk } from "@/modules/copilot/limit";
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
  if (!mayAsk(member.id)) return refuse(429, "That is a lot of questions. Try again in a few minutes.");

  const startedAt = performance.now();
  try {
    const answer = await answerQuestion(
      {
        client: await createClient(),
        member,
        loadDraft: loadCustomerDraft,
        model: createGeminiTextModel(process.env.GEMINI_API_KEY, process.env.GEMINI_MODEL || undefined),
        // Never the question or the answer: both can name a customer.
        onModelCall: (call) => console.info("Copilot model call", JSON.stringify(call)),
      },
      input.data,
    );
    const intent = answer.status === "answered" ? answer.intent : null;
    console.info("Copilot", JSON.stringify({ status: answer.status, intent, ms: Math.round(performance.now() - startedAt) }));
    return Response.json(answer);
  } catch (error) {
    console.error("Copilot failed", error);
    return refuse(500, "Your records could not be read. Try again.");
  }
}
