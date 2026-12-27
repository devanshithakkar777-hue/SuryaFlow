import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * Current counts for any office page. They read the same views as the Analytics page, so two pages
 * cannot disagree. Definitions: docs/product/management-analytics.md.
 */
export async function getCurrentCounts() {
  const supabase = await createClient();
  const exact = { count: "exact", head: true } as const;
  const applications = () => supabase.from("metric_applications").select("id", exact);
  const documents = () => supabase.from("metric_documents").select("id", exact);
  const tasks = () => supabase.from("metric_tasks").select("id", exact);
  const queries = {
    activeApplications: applications().is("is_active", true),
    needAttention: applications().is("needs_attention", true),
    noRecentProgress: applications().is("no_recent_progress", true),
    awaitingDocuments: applications().is("awaiting_documents", true),
    awaitingOfficialUpdate: applications().is("awaiting_official_update", true),
    completedApplications: applications().eq("status", "completed"),
    documentsToReview: documents().is("is_current", true).eq("status", "pending_review"),
    unfinishedTasks: tasks().is("is_unfinished", true),
    overdueTasks: tasks().is("is_overdue", true),
    blockedTasks: tasks().is("is_blocked", true),
    blockedFieldTasks: tasks().is("is_blocked", true).is("is_field_task", true),
    upcomingFieldTasks: tasks().is("is_due_soon", true).is("is_field_task", true),
  };
  const names = Object.keys(queries) as (keyof typeof queries)[];
  const results = await Promise.all(names.map((name) => queries[name]));
  const failed = results.find((result) => result.error);
  if (failed) throw new Error("Could not load the counts", { cause: failed.error });
  return Object.fromEntries(names.map((name, index) => [name, results[index].count ?? 0])) as Record<
    keyof typeof queries,
    number
  >;
}
