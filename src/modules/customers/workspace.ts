import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { formatReference, todayInIndia } from "@/lib/format";
import { containsPattern } from "@/lib/search-params";
import type { Database } from "@/lib/supabase/database.types";
import { isLiveStatus, keysOf, STATUS_LABELS } from "@/modules/applications/labels";
import { attentionReasonSchema, summariseAttention } from "@/modules/overview/attention";
import { UNFINISHED } from "@/modules/tasks/labels";
import { installationPlan } from "./installation";

// Every query runs with the member's own session, so row-level security decides what is visible.
type Db = SupabaseClient<Database>;

export const CUSTOMER_PAGE_SIZE = 25;
export const CUSTOMER_VIEWS = {
  all: "All customers",
  active: "With an active application",
  attention: "Need attention",
  none: "No application yet",
} as const;
export const CUSTOMER_SORTS = {
  name: { column: "full_name", ascending: true },
  "-name": { column: "full_name", ascending: false },
  added: { column: "created_at", ascending: true },
  "-added": { column: "created_at", ascending: false },
} as const;

export type CustomerFilters = {
  search: string;
  view: keyof typeof CUSTOMER_VIEWS;
  town: string;
  ownerId: string;
  sort: keyof typeof CUSTOMER_SORTS;
  page: number;
};

// Postgres reports every view column as nullable, so the shape is checked here.
const customerRowSchema = z
  .object({
    id: z.string(),
    full_name: z.string(),
    phone: z.string(),
    email: z.string().nullable(),
    created_at: z.string(),
    cases: z.array(
      z.object({
        id: z.string(),
        reference_no: z.number(),
        status: z.enum(keysOf(STATUS_LABELS)),
        site_city: z.string(),
        stage_label: z.string(),
        last_progress_at: z.string(),
        needs_attention: z.boolean(),
        // A closed application has no state.
        attention_state: z.enum(["on_track", "needs_attention", "blocked"]).nullable(),
      }),
    ),
  })
  .transform(({ cases, ...customer }) => {
    const live = cases.filter((item) => isLiveStatus(item.status));
    const dates = cases.map((item) => item.last_progress_at).sort();
    return {
      ...customer,
      cases,
      live,
      towns: [...new Set(cases.map((item) => item.site_city))],
      attention: live.filter((item) => item.needs_attention).length,
      blocked: live.filter((item) => item.attention_state === "blocked").length,
      lastProgressAt: dates.at(-1) ?? null,
    };
  });
export type CustomerRow = z.infer<typeof customerRowSchema>;

export async function listCustomerRows(db: Db, { search, view, town, ownerId, sort, page }: CustomerFilters) {
  const { column, ascending } = CUSTOMER_SORTS[sort];
  // "match" only narrows the customers. "cases" still lists all their applications.
  let query = db
    .from("customer_list")
    .select(
      `id, full_name, phone, email, created_at,
       cases:application_list(id, reference_no, status, site_city, stage_label, last_progress_at, needs_attention, attention_state),
       match:application_list(id)`,
      { count: "exact" },
    )
    .order(column, { ascending })
    .order("id")
    .order("reference_no", { referencedTable: "cases", ascending: false })
    .range((page - 1) * CUSTOMER_PAGE_SIZE, page * CUSTOMER_PAGE_SIZE - 1);
  if (search) query = query.like("search_text", containsPattern(search));
  if (view === "active") query = query.gt("live_count", 0);
  if (view === "none") query = query.eq("application_count", 0);
  if (view === "attention") query = query.is("match.needs_attention", true);
  if (town) query = query.eq("match.site_city", town);
  if (ownerId) query = query.eq("match.owner_id", ownerId);
  if (view === "attention" || town || ownerId) query = query.not("match", "is", null);
  const { data, error, count } = await query;
  // PGRST103: the page is past the end, for example after a filter change.
  if (error && error.code !== "PGRST103") throw new Error("Could not load customers", { cause: error });
  return { customers: z.array(customerRowSchema).parse(data ?? []), total: count ?? 0 };
}

/** How many customers each view holds, whatever the other filters say. */
export async function countCustomerViews(db: Db): Promise<Record<keyof typeof CUSTOMER_VIEWS, number>> {
  const all = () => db.from("customer_list").select("id", { count: "exact", head: true });
  const results = await Promise.all([
    all(),
    all().gt("live_count", 0),
    db
      .from("customer_list")
      .select("id, match:application_list!inner(id)", { count: "exact", head: true })
      .is("match.needs_attention", true),
    all().eq("application_count", 0),
  ]);
  for (const { error } of results) if (error) throw new Error("Could not count the customers", { cause: error });
  const [total, active, attention, none] = results.map((result) => result.count ?? 0);
  return { all: total, active, attention, none };
}

/** Towns that have a site, for the filter. */
export async function listTowns(db: Db): Promise<string[]> {
  const { data, error } = await db.from("applications").select("site_city").order("site_city");
  if (error) throw new Error("Could not load the towns", { cause: error });
  return [...new Set(data.map((row) => row.site_city))];
}

/** A customer with everything recorded on their applications, or null when they do not exist here. */
export async function getCustomerWorkspace(db: Db, id: string) {
  const customer = await db
    .from("customers")
    .select(
      `id, full_name, phone, email, created_at,
       applications(id, reference_no, status, utility_code, consumer_number, portal_application_no, site_address,
         site_city, site_pincode, capacity_kwp, financing, last_progress_at, scheme_version_id,
         scheme_stages(label, position), utilities(name),
         owner:profiles!applications_org_id_owner_id_fkey(full_name),
         stage_events(kind, occurred_on, recorded_at, stage:scheme_stages!stage_events_to_stage_id_fkey(code)))`,
    )
    .eq("id", id)
    .order("reference_no", { referencedTable: "applications", ascending: false })
    .maybeSingle();
  if (customer.error) throw new Error("Could not load the customer", { cause: customer.error });
  if (!customer.data) return null;

  const ids = customer.data.applications.map((application) => application.id);
  const [documents, tasks, installations, stages, attention] = await Promise.all([
    db
      .from("documents")
      .select("id, application_id, original_name, status, uploaded_at, rejection_reason, document_types(label)")
      .in("application_id", ids)
      .neq("status", "superseded")
      .order("uploaded_at", { ascending: false }),
    db
      .from("tasks")
      .select(
        `id, application_id, title, due_on, visit_on, visit_from, visit_to, status, progress_note,
         assignee:profiles!tasks_org_id_assignee_id_fkey(full_name)`,
      )
      .in("application_id", ids)
      .in("status", UNFINISHED)
      .order("due_on", { nullsFirst: false })
      .order("created_at"),
    db
      .from("tasks")
      .select(
        `id, application_id, status, due_on, visit_on, visit_from, visit_to, completed_at,
         assignee:profiles!tasks_org_id_assignee_id_fkey(full_name)`,
      )
      .in("application_id", ids)
      .eq("category", "installation"),
    db.from("scheme_stages").select("scheme_version_id, position"),
    db
      .from("attention_queue")
      .select("application_id, reasons")
      .in("application_id", ids)
      .order("all_acknowledged")
      .order("priority")
      .order("earliest_due_on", { nullsFirst: false }),
  ]);
  for (const { error } of [documents, tasks, installations, stages, attention]) {
    if (error) throw new Error("Could not load the customer's work", { cause: error });
  }
  const today = todayInIndia();
  return {
    ...customer.data,
    applications: customer.data.applications.map(({ stage_events, ...application }) => {
      const steps = (stages.data ?? []).filter((stage) => stage.scheme_version_id === application.scheme_version_id);
      return {
        ...application,
        reference: formatReference(application.reference_no),
        step: steps.filter((stage) => stage.position <= application.scheme_stages.position).length,
        stepCount: steps.length,
        installation: installationPlan(
          (installations.data ?? []).filter((task) => task.application_id === application.id),
          installedOn(stage_events),
          today,
        ),
      };
    }),
    documents: documents.data ?? [],
    tasks: tasks.data ?? [],
    attention: (attention.data ?? []).flatMap((row) => {
      const reasons = z.array(attentionReasonSchema).parse(row.reasons);
      if (!row.application_id || reasons.length === 0) return [];
      return [
        {
          applicationId: row.application_id,
          ...summariseAttention(reasons, { applicationId: row.application_id, today }),
        },
      ];
    }),
  };
}
export type CustomerDetail = NonNullable<Awaited<ReturnType<typeof getCustomerWorkspace>>>;

const INSTALLED_STAGE = "installed";
type StageEvent = { kind: string; occurred_on: string; recorded_at: string; stage: { code: string } | null };

/** The date staff recorded for "Installed on site", unless the case was moved back since. */
export function installedOn(events: StageEvent[]): string | null {
  const newestFirst = [...events].sort((a, b) => b.recorded_at.localeCompare(a.recorded_at));
  const lastMoveBack = newestFirst.find((event) => event.kind === "move_back")?.recorded_at ?? "";
  const installed = newestFirst.find((event) => event.stage?.code === INSTALLED_STAGE && event.kind !== "move_back");
  return installed && installed.recorded_at > lastMoveBack ? installed.occurred_on : null;
}

const DUPLICATE_LIMIT = 5;
export type PossibleDuplicate = { id: string; fullName: string; phone: string; same: string[] };

/**
 * Other customers with the same mobile number, email or full name. Families share numbers and names,
 * so this is a question for staff. Nothing is merged.
 */
export async function findPossibleDuplicates(
  db: Db,
  { id, fullName, phone, email }: { id?: string; fullName?: string; phone?: string; email?: string | null },
): Promise<PossibleDuplicate[]> {
  const exactly = (value: string) => value.trim().replace(/[\\%_]/g, "\\$&");
  const search = (label: string, column: "phone" | "email" | "full_name", value: string | null | undefined) => {
    if (!value) return [];
    let query = db.from("customers").select("id, full_name, phone").order("created_at").limit(DUPLICATE_LIMIT);
    query = column === "phone" ? query.eq("phone", value) : query.ilike(column, exactly(value));
    if (id) query = query.neq("id", id);
    return [query.then((result) => ({ label, ...result }))];
  };
  const results = await Promise.all([
    ...search("mobile number", "phone", phone),
    ...search("email", "email", email),
    ...search("name", "full_name", fullName),
  ]);
  const found = new Map<string, PossibleDuplicate>();
  for (const { label, data, error } of results) {
    if (error) throw new Error("Could not look for duplicates", { cause: error });
    for (const row of data) {
      const known = found.get(row.id) ?? { id: row.id, fullName: row.full_name, phone: row.phone, same: [] };
      known.same.push(label);
      found.set(row.id, known);
    }
  }
  return [...found.values()].sort((a, b) => b.same.length - a.same.length);
}
