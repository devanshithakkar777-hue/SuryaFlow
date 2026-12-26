import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function listMyOpenTasks(memberId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tasks")
    .select("id, title, instructions, due_on, status")
    .eq("assignee_id", memberId)
    .in("status", ["open", "in_progress", "blocked"])
    .order("due_on", { ascending: true, nullsFirst: false });
  if (error) throw new Error("Could not load your tasks", { cause: error });
  return data;
}
