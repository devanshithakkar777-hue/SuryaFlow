import "server-only";
import { z } from "zod";
import { containsPattern } from "@/lib/search-params";
import { createClient } from "@/lib/supabase/server";
import { isLiveStatus, keysOf } from "@/modules/applications/labels";
import type { TaskStatus } from "@/modules/tasks/labels";
import { CONTACT_CHANNEL_LABELS, CONTACT_TOPIC_LABELS, type ContactTopic } from "./labels";

export const CONTACT_PAGE_SIZE = 25;

const contactRowSchema = z.object({
  id: z.string(),
  customer_id: z.string(),
  application_id: z.string().nullable(),
  customer_name: z.string(),
  reference_no: z.number().nullable(),
  channel: z.enum(keysOf(CONTACT_CHANNEL_LABELS)),
  topic: z.enum(keysOf(CONTACT_TOPIC_LABELS)),
  contact_name: z.string().nullable(),
  summary: z.string(),
  contacted_on: z.string(),
  contacted_at: z.string().nullable(),
  recorded_by_name: z.string(),
  recorded_at: z.string(),
  withdrawn_reason: z.string().nullable(),
  withdrawn_at: z.string().nullable(),
  withdrawn_by_name: z.string().nullable(),
});
export type ContactRow = z.infer<typeof contactRowSchema>;

const COLUMNS =
  "id, customer_id, application_id, customer_name, reference_no, channel, topic, contact_name, summary, contacted_on, contacted_at, recorded_by_name, recorded_at, withdrawn_reason, withdrawn_at, withdrawn_by_name";

type ContactFilters = {
  search?: string;
  topic?: ContactTopic | "all";
  customerId?: string;
  applicationId?: string;
  page?: number;
  pageSize?: number;
};

/** Contact from customers, latest day first. Withdrawn entries stay in the list and say so. */
export async function listContacts(filters: ContactFilters) {
  const { page = 1, pageSize = CONTACT_PAGE_SIZE } = filters;
  const supabase = await createClient();
  let query = supabase
    .from("customer_contact_list")
    .select(COLUMNS, { count: "exact" })
    .order("contacted_on", { ascending: false })
    .order("recorded_at", { ascending: false })
    .order("id")
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (filters.search) query = query.like("search_text", containsPattern(filters.search));
  if (filters.topic && filters.topic !== "all") query = query.eq("topic", filters.topic);
  if (filters.applicationId) query = query.eq("application_id", filters.applicationId);
  else if (filters.customerId) query = query.eq("customer_id", filters.customerId);
  const { data, error, count } = await query;
  // PGRST103: the page is past the end, for example after a filter change.
  if (error && error.code !== "PGRST103") throw new Error("Could not load customer contact", { cause: error });
  return { contacts: z.array(contactRowSchema).parse(data ?? []), total: count ?? 0 };
}

/** One entry, or null when it does not exist here. */
export async function getContact(id: string): Promise<ContactRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("customer_contact_list").select(COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error("Could not load the contact entry", { cause: error });
  return data && contactRowSchema.parse(data);
}

export function contactHref(target: { applicationId?: string; customerId?: string }) {
  const query = new URLSearchParams();
  if (target.applicationId) query.set("application", target.applicationId);
  else if (target.customerId) query.set("customer", target.customerId);
  return `/communications/contacts/new?${query}`;
}

const followUpSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.custom<TaskStatus>((value) => typeof value === "string"),
  due_on: z.string().nullable(),
  assignee_name: z.string().nullable(),
});

/** The reminders made from one message or contact entry, newest first. */
export async function listFollowUps(source: "message" | "contact", sourceId: string) {
  const supabase = await createClient();
  const links = await supabase
    .from("customer_follow_ups")
    .select("task_id")
    .eq(source === "message" ? "message_id" : "contact_id", sourceId);
  if (links.error) throw new Error("Could not load the reminders", { cause: links.error });
  if (links.data.length === 0) return [];
  const tasks = await supabase
    .from("task_list")
    .select("id, title, status, due_on, assignee_name")
    .in("id", links.data.map((link) => link.task_id))
    .order("created_at", { ascending: false });
  if (tasks.error) throw new Error("Could not load the reminders", { cause: tasks.error });
  return z.array(followUpSchema).parse(tasks.data);
}

/** Why no reminder can be added to an entry, or null when one can. Tasks belong to a live application. */
export async function whyNoFollowUp(applicationId: string | null): Promise<string | null> {
  if (!applicationId) return "A reminder is a task on an application, and this entry is not about one.";
  const supabase = await createClient();
  const { data, error } = await supabase.from("applications").select("status").eq("id", applicationId).maybeSingle();
  if (error) throw new Error("Could not load the application", { cause: error });
  return data && isLiveStatus(data.status) ? null : "The application is closed, so it gets no new tasks.";
}
