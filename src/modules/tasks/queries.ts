import "server-only";
import { todayInIndia } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { UNFINISHED } from "./labels";

export const TASK_PAGE_SIZE = 25;
export type TaskFilters = { show: "unfinished" | "overdue" | "done"; assigneeId: string; page: number };

/** Tasks across applications, for the office. */
export async function listTasks({ show, assigneeId, page }: TaskFilters) {
  const supabase = await createClient();
  let query = supabase
    .from("tasks")
    .select(
      `id, title, due_on, status, progress_note, completion_note, completed_at, assignee_id,
       applications(id, reference_no, customers(full_name))`,
      { count: "exact" },
    )
    .range((page - 1) * TASK_PAGE_SIZE, page * TASK_PAGE_SIZE - 1);
  if (show === "done") query = query.eq("status", "done").order("completed_at", { ascending: false });
  else query = query.in("status", UNFINISHED).order("due_on", { nullsFirst: false }).order("id");
  if (show === "overdue") query = query.lt("due_on", todayInIndia());
  if (assigneeId) query = query.eq("assignee_id", assigneeId);
  const { data, error, count } = await query;
  // PGRST103: the page is past the end, for example after a filter change.
  if (error && error.code !== "PGRST103") throw new Error("Could not load tasks", { cause: error });
  return { tasks: data ?? [], total: count ?? 0 };
}

/** A technician's unfinished tasks with the site details they are allowed to see. */
export async function listMyFieldTasks(memberId: string) {
  const supabase = await createClient();
  const [tasks, sites] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, application_id, title, instructions, due_on, status, progress_note")
      .eq("assignee_id", memberId)
      .in("status", UNFINISHED)
      .order("due_on", { nullsFirst: false })
      .order("id"),
    supabase.rpc("my_task_sites"),
  ]);
  if (tasks.error) throw new Error("Could not load your tasks", { cause: tasks.error });
  if (sites.error) throw new Error("Could not load your sites", { cause: sites.error });
  const siteByTask = new Map(sites.data.map((site) => [site.task_id, site]));
  return tasks.data.flatMap((task) => {
    const site = siteByTask.get(task.id);
    return site ? [{ ...task, site }] : [];
  });
}

export async function listMyFinishedTasks(memberId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tasks")
    .select("id, title, completed_at, completion_note")
    .eq("assignee_id", memberId)
    .eq("status", "done")
    .order("completed_at", { ascending: false })
    .limit(10);
  if (error) throw new Error("Could not load your finished tasks", { cause: error });
  return data;
}

/** What this technician has sent for one task. */
export async function listMyTaskFiles(taskId: string, memberId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("documents")
    .select("id, original_name, uploaded_at, document_types(label)")
    .eq("task_id", taskId)
    .eq("uploaded_by", memberId)
    .order("uploaded_at", { ascending: false });
  if (error) throw new Error("Could not load your files", { cause: error });
  return data;
}
