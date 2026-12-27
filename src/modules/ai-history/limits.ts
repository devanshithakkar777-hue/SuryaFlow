import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { AiRefusal } from "./refusal";

/** The kinds in the ai_limits table. Document readings are counted by start_extraction itself. */
export type AiUseKind = "document_type" | "question" | "case_summary" | "message_wording";

/**
 * Counts one AI use for a member, or says why it is refused. The count is in the database, so a
 * restart does not clear it. Take memberId from the session. If the count cannot be kept, the AI is
 * not used: every feature works without it.
 */
export async function claimAiUse(memberId: string, kind: AiUseKind): Promise<AiRefusal | "not_counted" | null> {
  const { data, error } = await createAdminClient().rpc("claim_ai_use", { p_member_id: memberId, p_kind: kind });
  if (error) {
    console.error("AI use not counted", kind, error.code);
    return "not_counted";
  }
  return data as AiRefusal | null;
}

/** What the company used today, only for kinds that were used. */
export async function listAiUseToday() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("ai_use_today").select("kind, label, used, per_day").order("label");
  if (error) throw new Error("Could not load today's AI use", { cause: error });
  return data;
}
