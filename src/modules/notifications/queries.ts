import "server-only";
import { z } from "zod";
import { formatReference, todayInIndia } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { reasonSchema } from "@/modules/monitoring/rules";
import { UNFINISHED } from "@/modules/tasks/labels";
import { toActionItems } from "./action-items";

export const MESSAGE_PAGE_SIZE = 10;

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

/** How much work waits now, counted from the records themselves, so reading a message never clears it. */
export async function countOpenWork(memberId: string) {
  const supabase = await createClient();
  const [overdue, counts] = await Promise.all([
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("assignee_id", memberId)
      .in("status", UNFINISHED)
      .lt("due_on", todayInIndia()),
    supabase.from("task_counts").select("blocked, review, needs_owner").single(),
  ]);
  const error = overdue.error ?? counts.error;
  if (error) throw new Error("Could not count your open work", { cause: error });
  return {
    overdue: overdue.count ?? 0,
    blocked: counts.data?.blocked ?? 0,
    review: counts.data?.review ?? 0,
    needsOwner: counts.data?.needs_owner ?? 0,
  };
}

/** More than a small office can act on in a day. The page says when there is more. */
const WORK_LIMIT = 100;
const caseSchema = z.object({
  application_id: z.string(),
  owner_id: z.string().nullable(),
  reference_no: z.number(),
  customer_name: z.string(),
  site_city: z.string(),
  reasons: z.array(reasonSchema),
});
const aboutCase = (row: { customer_name: string | null; reference_no: number | null; site_city: string | null }) =>
  `${row.customer_name}, ${formatReference(row.reference_no ?? 0)}, ${row.site_city}`;

/** Each thing that waits for this person or for the whole office, most urgent first. */
export async function listOpenWork(memberId: string) {
  const supabase = await createClient();
  const [cases, finished] = await Promise.all([
    supabase
      .from("attention_queue")
      .select("application_id, owner_id, reference_no, customer_name, site_city, reasons", { count: "exact" })
      .or(`owner_id.eq.${memberId},responsible_ids.cs.{${memberId}},kinds.ov.{blocked_task,unassigned_task}`)
      .order("all_acknowledged")
      .order("priority")
      .order("earliest_due_on", { nullsFirst: false })
      .order("last_progress_at")
      .limit(WORK_LIMIT),
    supabase
      .from("task_list")
      .select("id, title, completion_note, customer_name, reference_no, site_city", { count: "exact" })
      .eq("review", "waiting")
      .order("completed_at")
      .limit(WORK_LIMIT),
  ]);
  const error = cases.error ?? finished.error;
  if (error) throw new Error("Could not load your open work", { cause: error });
  return {
    ...toActionItems({
      cases: z.array(caseSchema).parse(cases.data).map((row) => ({
        applicationId: row.application_id,
        ownerId: row.owner_id,
        about: aboutCase(row),
        reasons: row.reasons,
      })),
      finished: finished.data!.map((row) => ({
        taskId: row.id!,
        title: row.title!,
        note: row.completion_note,
        about: aboutCase(row),
      })),
      memberId,
      today: todayInIndia(),
    }),
    cut: (cases.count ?? 0) > WORK_LIMIT || (finished.count ?? 0) > WORK_LIMIT,
  };
}
