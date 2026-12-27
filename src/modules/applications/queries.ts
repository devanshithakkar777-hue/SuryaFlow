import "server-only";
import { z } from "zod";
import { containsPattern } from "@/lib/search-params";
import { todayInIndia } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { attentionReasonSchema, describeReasons } from "@/modules/overview/attention";
import { reasonSchema } from "@/modules/monitoring/rules";
import { keysOf, STATUS_LABELS, type ApplicationStatus } from "./labels";

export const APPLICATION_PAGE_SIZE = 25;

export const SORT_LABELS = {
  newest: "Newest first",
  urgent: "Most urgent first",
  quiet: "Longest without activity",
  customer: "Customer name",
} as const;
export type ApplicationSort = keyof typeof SORT_LABELS;

const SORTS: Record<ApplicationSort, { column: "reference_no" | "priority" | "last_activity_at" | "customer_name"; ascending: boolean }> = {
  newest: { column: "reference_no", ascending: false },
  urgent: { column: "priority", ascending: true },
  quiet: { column: "last_activity_at", ascending: true },
  customer: { column: "customer_name", ascending: true },
};

export type ApplicationFilters = {
  search: string;
  /** "live" means open or on hold. */
  status: ApplicationStatus | "live" | "all";
  stage: string;
  ownerId: string;
  needsAttention: boolean;
  /** Whether every document for the next stage is verified. */
  documents?: "any" | "complete" | "incomplete";
  sort?: ApplicationSort;
  page: number;
};

const applicationRowSchema = z.object({
  id: z.string(),
  reference_no: z.number(),
  status: z.enum(keysOf(STATUS_LABELS)),
  customer_name: z.string(),
  site_city: z.string(),
  utility_code: z.string(),
  stage_code: z.string(),
  stage_label: z.string(),
  owner_name: z.string(),
  portal_application_no: z.string().nullable(),
  documents_needed: z.number(),
  documents_ready: z.number(),
  unfinished_tasks: z.number(),
  blocked_tasks: z.number(),
  overdue_tasks: z.number(),
  last_activity_at: z.string().nullable(),
  top_reason: attentionReasonSchema.nullable(),
});

export async function listApplications(filters: ApplicationFilters) {
  const supabase = await createClient();
  const sort = SORTS[filters.sort ?? "newest"];
  let query = supabase
    .from("application_worklist")
    .select(
      `id, reference_no, status, customer_name, site_city, utility_code, stage_code, stage_label, owner_name, portal_application_no,
       documents_needed, documents_ready, unfinished_tasks, blocked_tasks, overdue_tasks, last_activity_at, top_reason`,
      { count: "exact" },
    )
    .order(sort.column, { ascending: sort.ascending, nullsFirst: false })
    // Keeps pages stable when several rows sort the same.
    .order("id")
    .range((filters.page - 1) * APPLICATION_PAGE_SIZE, filters.page * APPLICATION_PAGE_SIZE - 1);
  if (filters.search) query = query.like("search_text", containsPattern(filters.search));
  if (filters.status === "live") query = query.in("status", ["open", "on_hold"]);
  else if (filters.status !== "all") query = query.eq("status", filters.status);
  if (filters.stage) query = query.eq("stage_code", filters.stage);
  if (filters.ownerId) query = query.eq("owner_id", filters.ownerId);
  if (filters.needsAttention) query = query.is("needs_attention", true);
  if (filters.documents && filters.documents !== "any") query = query.is("documents_complete", filters.documents === "complete");
  const { data, error, count } = await query;
  // PGRST103: the page is past the end, for example after a filter change.
  if (error && error.code !== "PGRST103") throw new Error("Could not load applications", { cause: error });
  const today = todayInIndia();
  const applications = z
    .array(applicationRowSchema)
    .parse(data ?? [])
    .map(({ top_reason, ...row }) => ({
      ...row,
      topReason: top_reason ? describeReasons([top_reason], today)[0] : null,
    }));
  return { applications, total: count ?? 0 };
}

/** Stages of every published version, for the list filter. */
export async function listStageOptions() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("scheme_stages").select("code, label").order("position");
  if (error) throw new Error("Could not load the stages", { cause: error });
  return [...new Map(data.map((stage) => [stage.code, stage.label]))].map(([value, label]) => ({ value, label }));
}

export async function listUtilityOptions() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("utilities").select("code, name").order("code");
  if (error) throw new Error("Could not load the DISCOMs", { cause: error });
  return data.map((utility) => ({ value: utility.code, label: `${utility.code}, ${utility.name}` }));
}

/** Document types that can be uploaded, for the office or for technicians. */
export async function listDocumentTypes({ fieldOnly = false } = {}) {
  const supabase = await createClient();
  let query = supabase.from("document_types").select("code, label").order("label");
  if (fieldOnly) query = query.eq("field_can_upload", true);
  const { data, error } = await query;
  if (error) throw new Error("Could not load the document types", { cause: error });
  return data;
}

const statusChangeSchema = z.object({
  id: z.number(),
  at: z.string(),
  actor_id: z.string().nullable(),
  from_status: z.enum(keysOf(STATUS_LABELS)),
  to_status: z.enum(keysOf(STATUS_LABELS)),
  reason: z.string().nullable(),
  evidence_document_id: z.string().nullable(),
});

/** Everything the workspace shows about one application, or null when it does not exist here. */
export async function getApplication(id: string) {
  const supabase = await createClient();
  const [application, documents, events, tasks, attention, notes, statusHistory, equipment] = await Promise.all([
    supabase
      .from("applications")
      .select(
        `id, reference_no, status, status_reason, status_evidence_id, utility_code, consumer_number, portal_application_no,
         site_address, site_city, site_pincode, capacity_kwp, financing, owner_id, current_stage_id, last_progress_at,
         created_at, customers(id, full_name, phone, email), utilities(name),
         scheme_versions(version, schemes(code, name),
           scheme_stages(id, code, label, position, actor, is_official, is_skippable, deadline_note),
           scheme_document_requirements(document_type, required_for_stage, basis, note, document_types(label, from_customer)))`,
      )
      .eq("id", id)
      .order("position", { referencedTable: "scheme_versions.scheme_stages" })
      .maybeSingle(),
    supabase
      .from("documents")
      .select("id, document_type, original_name, status, rejection_reason, uploaded_at, document_types(label), findings!findings_document_fkey(severity, status)")
      .eq("application_id", id)
      .neq("status", "superseded")
      .order("uploaded_at", { ascending: false }),
    supabase
      .from("stage_events")
      .select(
        "id, kind, to_stage_id, occurred_on, source, note, recorded_at, evidence_document_id, profiles(full_name), documents(original_name)",
      )
      .eq("application_id", id)
      .order("recorded_at", { ascending: false }),
    supabase
      .from("tasks")
      .select(
        "id, title, instructions, assignee_id, due_on, visit_on, visit_from, visit_to, status, progress_note, completion_note, completed_at",
      )
      .eq("application_id", id)
      .order("due_on", { ascending: true, nullsFirst: false })
      .order("created_at"),
    supabase.from("attention_queue").select("reasons").eq("application_id", id).maybeSingle(),
    supabase
      .from("application_notes")
      .select("id, body, created_at, profiles(full_name)")
      .eq("application_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("application_status_history")
      .select("id, at, actor_id, from_status, to_status, reason, evidence_document_id")
      .eq("application_id", id)
      .order("id", { ascending: false }),
    supabase
      .from("application_equipment")
      .select("id, kind, make, model, quantity, serial_numbers, updated_at")
      .eq("application_id", id)
      .is("removed_at", null)
      .order("created_at"),
  ]);
  for (const { error } of [application, documents, events, tasks, attention, notes, statusHistory, equipment]) {
    if (error) throw new Error("Could not load the application", { cause: error });
  }
  if (!application.data) return null;
  const reasons = z.array(reasonSchema).parse(attention.data?.reasons ?? []);
  return {
    ...application.data,
    documents: documents.data ?? [],
    events: events.data ?? [],
    tasks: tasks.data ?? [],
    attention: reasons,
    reasons: describeReasons(reasons, todayInIndia()),
    notes: notes.data ?? [],
    equipment: equipment.data ?? [],
    statusHistory: z.array(statusChangeSchema).parse(statusHistory.data ?? []),
  };
}
export type ApplicationDetail = NonNullable<Awaited<ReturnType<typeof getApplication>>>;
