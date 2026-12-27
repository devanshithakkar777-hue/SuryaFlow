import "server-only";
import { recordAiRun } from "@/modules/ai-history/record";
import { estimateCostUsd } from "@/modules/document-intelligence/model";
import type { ModelCall } from "./answer";
import { COPILOT_PROMPT_VERSION } from "./prompt";
import type { MemberClient } from "./retrieval";

/** Saves the AI calls behind one question to the shared history. Never the question or the answer. */
export async function recordCalls(client: MemberClient, memberId: string, calls: readonly ModelCall[]): Promise<void> {
  // Without a key nothing was sent, so there is no call to record.
  const made = calls.filter((call) => call.outcome !== "not_configured");
  if (made.length === 0) return;
  const { data: profile } = await client.from("profiles").select("org_id").eq("id", memberId).maybeSingle();
  if (!profile) return;
  await Promise.all(
    made.map((call) =>
      recordAiRun({
        orgId: profile.org_id,
        feature: call.purpose === "understand" ? "copilot_question" : "copilot_summary",
        applicationId: call.applicationId,
        requestedBy: memberId,
        provider: call.provider,
        model: call.model,
        promptVersion: COPILOT_PROMPT_VERSION,
        errorCode: call.outcome === "ok" ? null : call.outcome,
        durationMs: call.durationMs,
        inputTokens: call.inputTokens,
        outputTokens: call.outputTokens,
        costUsd: estimateCostUsd(call.model, call.inputTokens, call.outputTokens),
      }),
    ),
  );
}
