import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { containsPattern } from "@/lib/search-params";
import type { Database } from "@/lib/supabase/database.types";
import { reasonSchema } from "@/modules/monitoring/rules";
import { UNFINISHED } from "@/modules/tasks/labels";

/**
 * Read-only queries for the copilot. The client must be the signed-in member's own, so row-level
 * security decides which rows exist. Only the columns an answer uses are read: never phone, email,
 * address, consumer number, or anything extracted from a document.
 */
export type MemberClient = SupabaseClient<Database>;

const MAX_MATCHES = 6;
const MAX_ROWS = 200;

const TASK_COLUMNS =
  "id, title, due_on, status, progress_note, assignee:profiles!tasks_org_id_assignee_id_fkey(full_name)" as const;

function failed(what: string, cause: unknown): never {
  throw new Error(`Copilot could not load ${what}`, { cause });
}

export async function loadCase(client: MemberClient, id: string) {
  const [application, documents, events, tasks] = await Promise.all([
    client
      .from("applications")
      .select(
        `id, reference_no, status, status_reason, current_stage_id, last_progress_at,
         customers(full_name), owner:profiles!applications_org_id_owner_id_fkey(full_name),
         scheme_versions(
           scheme_stages(id, code, label, position, actor, is_official, is_skippable),
           scheme_document_requirements(document_type, required_for_stage, basis, note, document_types(label, from_customer)))`,
      )
      .eq("id", id)
      .order("position", { referencedTable: "scheme_versions.scheme_stages" })
      .maybeSingle(),
    client
      .from("documents")
      .select("document_type, status, rejection_reason, findings!findings_document_fkey(severity, status)")
      .eq("application_id", id)
      .neq("status", "superseded")
      .order("uploaded_at", { ascending: false })
      .limit(MAX_ROWS),
    client
      .from("stage_events")
      .select("to_stage_id, occurred_on")
      .eq("application_id", id)
      .order("recorded_at", { ascending: false })
      .limit(MAX_ROWS),
    client
      .from("tasks")
      .select(TASK_COLUMNS)
      .eq("application_id", id)
      .in("status", UNFINISHED)
      .order("due_on", { nullsFirst: false })
      .order("id")
      .limit(MAX_ROWS),
  ]);
  for (const { error } of [application, documents, events, tasks]) if (error) failed("the application", error);
  if (!application.data) return null;
  return { ...application.data, documents: documents.data ?? [], events: events.data ?? [], tasks: tasks.data ?? [] };
}
export type CaseRecord = NonNullable<Awaited<ReturnType<typeof loadCase>>>;
export type TaskRecord = CaseRecord["tasks"][number];

export async function loadCustomer(client: MemberClient, id: string) {
  const { data, error } = await client
    .from("customers")
    .select(
      `id, full_name,
       applications(id, reference_no, status, last_progress_at, scheme_stages(label), tasks(status, due_on))`,
    )
    .eq("id", id)
    .order("reference_no", { referencedTable: "applications", ascending: false })
    .maybeSingle();
  if (error) failed("the customer", error);
  return data;
}
export type CustomerRecord = NonNullable<Awaited<ReturnType<typeof loadCustomer>>>;

/** Unfinished tasks across cases, the most overdue first. */
export async function loadTasks(
  client: MemberClient,
  { overdueBefore, assigneeId, limit }: { overdueBefore?: string; assigneeId?: string; limit: number },
) {
  let query = client
    .from("tasks")
    .select(`${TASK_COLUMNS}, applications(id, reference_no, customers(full_name))`, { count: "exact" })
    .in("status", UNFINISHED)
    .order("due_on", { nullsFirst: false })
    .order("id")
    .limit(limit);
  if (overdueBefore) query = query.lt("due_on", overdueBefore);
  if (assigneeId) query = query.eq("assignee_id", assigneeId);
  const { data, error, count } = await query;
  if (error) failed("the tasks", error);
  return { tasks: data ?? [], total: count ?? 0 };
}
export type TaskPage = Awaited<ReturnType<typeof loadTasks>>;

// Postgres reports every view column as nullable, so the shape is checked here.
const attentionRowSchema = z.object({
  application_id: z.string(),
  reference_no: z.number(),
  customer_name: z.string(),
  stage_label: z.string(),
  reasons: z.array(reasonSchema),
});
export type AttentionRecord = z.infer<typeof attentionRowSchema>;
const ATTENTION_COLUMNS = "application_id, reference_no, customer_name, stage_label, reasons" as const;

/** What the monitoring rules found on one case. Null when they found nothing. */
export async function loadCaseAttention(client: MemberClient, applicationId: string) {
  const { data, error } = await client
    .from("attention_queue")
    .select(ATTENTION_COLUMNS)
    .eq("application_id", applicationId)
    .maybeSingle();
  if (error) failed("what needs attention", error);
  return data && attentionRowSchema.parse(data);
}

/** Cases with something nobody has set aside, the most urgent first, in the order the overview uses. */
export async function loadAttention(client: MemberClient, limit: number) {
  const { data, error, count } = await client
    .from("attention_queue")
    .select(ATTENTION_COLUMNS, { count: "exact" })
    .is("all_acknowledged", false)
    .order("priority")
    .order("earliest_due_on", { nullsFirst: false })
    .order("last_progress_at")
    .limit(limit);
  if (error) failed("what needs attention", error);
  return { cases: z.array(attentionRowSchema).parse(data), total: count ?? 0 };
}
export type AttentionPage = Awaited<ReturnType<typeof loadAttention>>;

/** Every word must match, so "Asha Patel" finds a record with a middle name. */
const searchWords = (name: string) => name.replace(/'s\b/gi, "").split(/\s+/).filter(Boolean).slice(0, 6);

export type CaseMatch = { id: string; reference_no: number; customer_id: string; customers: { full_name: string } };
const MATCH_COLUMNS = "id, reference_no, customer_id, customers!inner(full_name)" as const;

async function findCase(client: MemberClient, column: "id" | "reference_no", value: string | number) {
  const { data, error } = await client.from("applications").select(MATCH_COLUMNS).eq(column, value).maybeSingle();
  if (error) failed("the application", error);
  return data satisfies CaseMatch | null;
}
export const findCaseById = (client: MemberClient, id: string) => findCase(client, "id", id);
export const findCaseByReference = (client: MemberClient, referenceNo: number) =>
  findCase(client, "reference_no", referenceNo);

export async function findCasesByCustomer(client: MemberClient, name: string): Promise<CaseMatch[]> {
  let query = client
    .from("applications")
    .select(MATCH_COLUMNS)
    .order("reference_no", { ascending: false })
    .limit(MAX_MATCHES);
  for (const word of searchWords(name)) query = query.ilike("customers.full_name", containsPattern(word));
  const { data, error } = await query;
  if (error) failed("matching applications", error);
  return data;
}

export async function findCustomers(client: MemberClient, name: string) {
  let query = client.from("customers").select("id, full_name").order("full_name").limit(MAX_MATCHES);
  for (const word of searchWords(name)) query = query.ilike("full_name", containsPattern(word));
  const { data, error } = await query;
  if (error) failed("matching customers", error);
  return data;
}

export async function customerOfCase(client: MemberClient, applicationId: string): Promise<string | null> {
  const { data, error } = await client.from("applications").select("customer_id").eq("id", applicationId).maybeSingle();
  if (error) failed("the application", error);
  return data?.customer_id ?? null;
}
