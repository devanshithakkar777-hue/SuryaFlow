import "server-only";
import { z } from "zod";
import { todayInIndia } from "@/lib/format";
import { containsPattern } from "@/lib/search-params";
import { createClient } from "@/lib/supabase/server";
import { addDays } from "@/modules/analytics/filters";
import { UNFINISHED, type TaskStatus } from "./labels";

/** Today and the next two days. task_counts uses the same number. */
const DUE_SOON_DAYS = 2;

// A view has no "not null" in its generated types, so the columns that always have a value are checked here.
const text = z.string().nullable();
const taskRow = z.object({
  id: z.string(),
  title: z.string(),
  status: z.custom<TaskStatus>((value) => typeof value === "string"),
  priority: z.string(),
  due_on: text,
  visit_on: text,
  visit_from: text,
  visit_to: text,
  review: text,
  rule: text,
  progress_note: text,
  completion_note: text,
  assignee_name: text,
  needs_owner: z.boolean(),
  completed_at: text,
  reference_no: z.number(),
  customer_name: z.string(),
  site_city: z.string(),
});

export const TASK_PAGE_SIZE = 25;
export const TASK_VIEWS = ["unfinished", "mine", "needs_owner", "overdue", "due_soon", "blocked", "review", "done"] as const;
export type TaskView = (typeof TASK_VIEWS)[number];
export const TASK_SORTS = ["due", "priority", "newest"] as const;
export type TaskFilters = {
  view: TaskView;
  memberId: string;
  search: string;
  assigneeId: string;
  category: string;
  highOnly: boolean;
  sort: (typeof TASK_SORTS)[number];
  page: number;
};

/** Tasks across applications, for the office. The views match task_counts in the database. */
export async function listTasks(filters: TaskFilters) {
  const { view, page } = filters;
  const supabase = await createClient();
  let query = supabase
    .from("task_list")
    .select(
      "id, title, status, priority, due_on, visit_on, visit_from, visit_to, review, rule, progress_note, completion_note, assignee_name, needs_owner, completed_at, reference_no, customer_name, site_city",
      { count: "exact" },
    )
    .range((page - 1) * TASK_PAGE_SIZE, page * TASK_PAGE_SIZE - 1);
  if (view === "done") query = query.eq("status", "done");
  else if (view === "review") query = query.eq("review", "waiting");
  else query = query.eq("is_unfinished", true);
  if (view === "mine") query = query.eq("assignee_id", filters.memberId);
  if (view === "needs_owner") query = query.eq("needs_owner", true);
  if (view === "blocked") query = query.eq("status", "blocked");
  const today = todayInIndia();
  if (view === "overdue") query = query.lt("due_on", today);
  if (view === "due_soon") query = query.gte("due_on", today).lte("due_on", addDays(today, DUE_SOON_DAYS));

  if (filters.search) query = query.like("search_text", containsPattern(filters.search));
  if (filters.assigneeId) query = query.eq("assignee_id", filters.assigneeId);
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.highOnly) query = query.eq("priority", "high");

  if (filters.sort === "newest") query = query.order("created_at", { ascending: false });
  else if (view === "done") query = query.order("completed_at", { ascending: false });
  else {
    // "high" sorts before "normal".
    if (filters.sort === "priority") query = query.order("priority");
    query = query.order("due_on", { nullsFirst: false });
  }
  const { data, error, count } = await query.order("id");
  // PGRST103: the page is past the end, for example after a filter change.
  if (error && error.code !== "PGRST103") throw new Error("Could not load tasks", { cause: error });
  return { tasks: z.array(taskRow).parse(data ?? []), total: count ?? 0 };
}

/** How many tasks each view holds, before any filter. */
export async function countTasks() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("task_counts").select("*").single();
  if (error) throw new Error("Could not count tasks", { cause: error });
  return data;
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
