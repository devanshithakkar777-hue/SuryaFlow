import "server-only";
import { formatReference, todayInIndia } from "@/lib/format";
import { listHref } from "@/lib/search-params";
import { createClient } from "@/lib/supabase/server";
import { UNFINISHED } from "@/modules/tasks/labels";

export const MESSAGE_PAGE_SIZE = 25;

/** The caller's own messages, newest first. */
export async function listMessages({ unreadOnly, page }: { unreadOnly: boolean; page: number }) {
  const supabase = await createClient();
  let query = supabase
    .from("notifications")
    // The case is empty for technicians, who cannot read applications.
    .select("id, kind, title, created_at, read_at, tasks(applications(reference_no, customers(full_name)))", { count: "exact" })
    .order("id", { ascending: false })
    .range((page - 1) * MESSAGE_PAGE_SIZE, page * MESSAGE_PAGE_SIZE - 1);
  if (unreadOnly) query = query.is("read_at", null);
  const { data, error, count } = await query;
  // PGRST103: the page is past the end, for example after messages were read.
  if (error && error.code !== "PGRST103") throw new Error("Could not load your updates", { cause: error });
  const messages = (data ?? []).map(({ tasks, ...message }) => {
    const application = tasks?.applications;
    return {
      ...message,
      about: application ? `${application.customers.full_name}, ${formatReference(application.reference_no)}` : null,
    };
  });
  return { messages, total: count ?? 0 };
}
export type Message = Awaited<ReturnType<typeof listMessages>>["messages"][number];

export async function countUnread(): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  if (error) throw new Error("Could not count your updates", { cause: error });
  return count ?? 0;
}

export type OpenWork = { label: string; count: number; href: string };

/** Work that waits for this person now, counted from the records themselves, so reading a message never clears it. */
export async function listOpenWork(memberId: string): Promise<OpenWork[]> {
  const supabase = await createClient();
  const exact = { count: "exact", head: true } as const;
  const [overdue, applications, counts] = await Promise.all([
    supabase
      .from("tasks")
      .select("id", exact)
      .eq("assignee_id", memberId)
      .in("status", UNFINISHED)
      .lt("due_on", todayInIndia()),
    supabase
      .from("application_list")
      .select("id", exact)
      .eq("owner_id", memberId)
      .in("status", ["open", "on_hold"])
      .eq("needs_attention", true),
    supabase.from("task_counts").select("blocked, review, needs_owner").single(),
  ]);
  const failed = [overdue, applications, counts].find((result) => result.error);
  if (failed) throw new Error("Could not load your open work", { cause: failed.error });
  return [
    {
      label: "Your overdue tasks",
      count: overdue.count ?? 0,
      href: listHref("/tasks", { show: "overdue", person: memberId }),
    },
    { label: "Blocked tasks", count: counts.data?.blocked ?? 0, href: "/tasks?show=blocked" },
    { label: "Finished field work to check", count: counts.data?.review ?? 0, href: "/tasks?show=review" },
    { label: "Tasks that need an owner", count: counts.data?.needs_owner ?? 0, href: "/tasks?show=needs_owner" },
    {
      label: "Your applications that need attention",
      count: applications.count ?? 0,
      href: listHref("/applications", { owner: memberId, attention: "1" }),
    },
  ].filter((item) => item.count > 0);
}
