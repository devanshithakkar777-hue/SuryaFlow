import "server-only";
import { createClient } from "@/lib/supabase/server";

export const AI_HISTORY_PAGE_SIZE = 25;

/** The organisation's AI calls, newest first. Row-level security limits it to office members. */
export async function listAiHistory(filters: { status: "succeeded" | "failed" | ""; page: number }) {
  const supabase = await createClient();
  let query = supabase
    .from("ai_history")
    .select(
      "id, feature, application_id, document_id, reference_no, requester_name, model, prompt_version, status, error_code, duration_ms, input_tokens, output_tokens, cost_usd, created_at, outcome, values_reviewed, values_changed",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .order("id")
    .range((filters.page - 1) * AI_HISTORY_PAGE_SIZE, filters.page * AI_HISTORY_PAGE_SIZE - 1);
  if (filters.status) query = query.eq("status", filters.status);
  const { data, error, count } = await query;
  // PGRST103: the page is past the end.
  if (error && error.code !== "PGRST103") throw new Error("Could not load the AI history", { cause: error });
  return { runs: data ?? [], total: count ?? 0 };
}
