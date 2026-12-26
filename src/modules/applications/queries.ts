import "server-only";
import { z } from "zod";
import { containsPattern } from "@/lib/search-params";
import { todayInIndia } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { attentionReasonSchema, describeReasons } from "@/modules/overview/attention";
import { keysOf, STATUS_LABELS, type ApplicationStatus } from "./labels";

export const APPLICATION_PAGE_SIZE = 25;

export type ApplicationFilters = {
  search: string;
  /** "live" means open or on hold. */
  status: ApplicationStatus | "live" | "all";
  stage: string;
  ownerId: string;
  needsAttention: boolean;
  page: number;
};

const applicationRowSchema = z.object({
  id: z.string(),
  reference_no: z.number(),
  status: z.enum(keysOf(STATUS_LABELS)),
  customer_name: z.string(),
  site_city: z.string(),
  utility_code: z.string(),
  stage_label: z.string(),
  owner_name: z.string(),
  last_progress_at: z.string(),
  needs_attention: z.boolean(),
});
export type ApplicationRow = z.infer<typeof applicationRowSchema>;

export async function listApplications(filters: ApplicationFilters) {
  const supabase = await createClient();
  let query = supabase
    .from("application_list")
    .select(
      "id, reference_no, status, customer_name, site_city, utility_code, stage_label, owner_name, last_progress_at, needs_attention",
      { count: "exact" },
    )
    .order("reference_no", { ascending: false })
    .range((filters.page - 1) * APPLICATION_PAGE_SIZE, filters.page * APPLICATION_PAGE_SIZE - 1);
  if (filters.search) query = query.like("search_text", containsPattern(filters.search));
  if (filters.status === "live") query = query.in("status", ["open", "on_hold"]);
  else if (filters.status !== "all") query = query.eq("status", filters.status);
  if (filters.stage) query = query.eq("stage_code", filters.stage);
  if (filters.ownerId) query = query.eq("owner_id", filters.ownerId);
  if (filters.needsAttention) query = query.is("needs_attention", true);
  const { data, error, count } = await query;
  // PGRST103: the page is past the end, for example after a filter change.
  if (error && error.code !== "PGRST103") throw new Error("Could not load applications", { cause: error });
  return { applications: z.array(applicationRowSchema).parse(data ?? []), total: count ?? 0 };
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

/** Everything the workspace shows about one application, or null when it does not exist here. */
export async function getApplication(id: string) {
  const supabase = await createClient();
  const [application, documents, events, tasks, attention] = await Promise.all([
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
      .select("id, title, instructions, assignee_id, due_on, status, progress_note, completion_note, completed_at")
      .eq("application_id", id)
      .order("due_on", { ascending: true, nullsFirst: false })
      .order("created_at"),
    supabase.from("attention_queue").select("reasons").eq("application_id", id).maybeSingle(),
  ]);
  for (const { error } of [application, documents, events, tasks, attention]) {
    if (error) throw new Error("Could not load the application", { cause: error });
  }
  if (!application.data) return null;
  const reasons = z.array(attentionReasonSchema).parse(attention.data?.reasons ?? []);
  return {
    ...application.data,
    documents: documents.data ?? [],
    events: events.data ?? [],
    tasks: tasks.data ?? [],
    reasons: describeReasons(reasons, todayInIndia()),
  };
}
export type ApplicationDetail = NonNullable<Awaited<ReturnType<typeof getApplication>>>;
