import "server-only";
import { todayInIndia } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { UNFINISHED } from "./labels";

export const TASK_PAGE_SIZE = 25;
export type TaskFilters = { show: "unfinished" | "blocked" | "overdue" | "done"; assigneeId: string; page: number };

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
  if (show === "blocked") query = query.eq("status", "blocked");
  if (show === "overdue") query = query.lt("due_on", todayInIndia());
  if (assigneeId) query = query.eq("assignee_id", assigneeId);
  const { data, error, count } = await query;
  // PGRST103: the page is past the end, for example after a filter change.
  if (error && error.code !== "PGRST103") throw new Error("Could not load tasks", { cause: error });
  return { tasks: data ?? [], total: count ?? 0 };
}

/** High enough to hold every blocked task of a small installer, so an old one is never announced as new. */
const ALERT_SIZE = 50;

/** Blocked tasks of this installer, most recently changed first, for the alert in the office header. */
export async function getBlockedTasks() {
  const supabase = await createClient();
  const { data, error, count } = await supabase
    .from("tasks")
    .select("id, title, progress_note, application_id", { count: "exact" })
    .eq("status", "blocked")
    .order("updated_at", { ascending: false })
    .limit(ALERT_SIZE);
  if (error) throw new Error("Could not load blocked tasks", { cause: error });
  return {
    count: count ?? 0,
    latest: data.map((task) => ({
      // A new note on the same task is news. Sending the same note twice is not.
      key: `${task.id} ${task.progress_note}`,
      title: task.title,
      note: task.progress_note,
      applicationId: task.application_id,
    })),
  };
}
export type BlockedTasks = Awaited<ReturnType<typeof getBlockedTasks>>;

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
