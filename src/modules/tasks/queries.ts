import "server-only";
import { todayInIndia } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { UNFINISHED } from "./labels";

export const TASK_PAGE_SIZE = 25;
export type TaskFilters = { show: "unfinished" | "blocked" | "overdue" | "review" | "done"; assigneeId: string; page: number };

/** Tasks across applications, for the office. */
export async function listTasks({ show, assigneeId, page }: TaskFilters) {
  const supabase = await createClient();
  let query = supabase
    .from("tasks")
    .select(
      `id, title, due_on, status, progress_note, completion_note, completed_at, assignee_id, priority, visit_on, visit_from, visit_to, outcome, review,
       applications(id, reference_no, customers(full_name))`,
      { count: "exact" },
    )
    .range((page - 1) * TASK_PAGE_SIZE, page * TASK_PAGE_SIZE - 1);
  if (show === "done") query = query.eq("status", "done").order("completed_at", { ascending: false });
  else if (show === "review") query = query.eq("review", "waiting").order("completed_at").order("id");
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
      .select("id, title, due_on, status, priority, visit_on, visit_from, visit_to, review")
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

const HISTORY_SIZE = 50;

/** A technician's finished work, newest first, with the case number and town only. */
export async function listMyFinishedTasks(memberId: string, limit = HISTORY_SIZE) {
  const supabase = await createClient();
  const [tasks, sites] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, title, completed_at, completion_note, outcome, review")
      .eq("assignee_id", memberId)
      .eq("status", "done")
      .order("completed_at", { ascending: false })
      .limit(limit),
    supabase.rpc("my_finished_sites"),
  ]);
  if (tasks.error) throw new Error("Could not load your finished tasks", { cause: tasks.error });
  if (sites.error) throw new Error("Could not load your finished tasks", { cause: sites.error });
  const siteByTask = new Map(sites.data.map((site) => [site.task_id, site]));
  return tasks.data.map((task) => ({ ...task, site: siteByTask.get(task.id) }));
}

/**
 * One task with its checklist, files and history, or null when the caller may not see it.
 * Row-level security decides: the office sees its own tasks, a technician only their own.
 */
export async function getTask(taskId: string) {
  const supabase = await createClient();
  const [task, checklist, files, events] = await Promise.all([
    supabase.from("tasks").select("*").eq("id", taskId).maybeSingle(),
    supabase
      .from("task_checklist_items")
      .select("id, section, label, is_required, state, note")
      .eq("task_id", taskId)
      .order("position"),
    supabase
      .from("documents")
      .select("id, original_name, uploaded_at, uploaded_by, status, rejection_reason, document_types(label)")
      .eq("task_id", taskId)
      .order("uploaded_at", { ascending: false }),
    supabase
      .from("task_events")
      .select("id, kind, from_value, to_value, reason, actor_id, at")
      .eq("task_id", taskId)
      .order("id", { ascending: false })
      .limit(100),
  ]);
  for (const { error } of [task, checklist, files, events]) {
    if (error) throw new Error("Could not load the task", { cause: error });
  }
  if (!task.data) return null;
  return { ...task.data, checklist: checklist.data ?? [], files: files.data ?? [], events: events.data ?? [] };
}
export type TaskDetail = NonNullable<Awaited<ReturnType<typeof getTask>>>;

/** Site details for one of the caller's own unfinished tasks. */
export async function getMyTaskSite(taskId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_task_sites").eq("task_id", taskId).maybeSingle();
  if (error) throw new Error("Could not load the site", { cause: error });
  return data;
}

/** The case a task belongs to, for the office. */
export async function getTaskCase(applicationId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("applications")
    .select("id, reference_no, status, owner_id, site_city, customers(full_name)")
    .eq("id", applicationId)
    .maybeSingle();
  if (error) throw new Error("Could not load the application", { cause: error });
  return data;
}

export async function listChecklists() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("checklist_templates")
    .select("id, name, items, is_active")
    .order("is_active", { ascending: false })
    .order("name");
  if (error) throw new Error("Could not load the checklists", { cause: error });
  return data;
}
