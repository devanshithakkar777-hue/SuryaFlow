import "server-only";
import { z } from "zod";
import { containsPattern } from "@/lib/search-params";
import { createClient } from "@/lib/supabase/server";

export const DOCUMENT_PAGE_SIZE = 25;
export const PROCESSING_STATES = ["uploaded", "processing", "extracted", "failed", "not_needed"] as const;
export const REVIEW_STATES = ["pending_review", "verified", "rejected", "superseded"] as const;
export type ProcessingState = (typeof PROCESSING_STATES)[number];
export type ReviewState = (typeof REVIEW_STATES)[number];

export type DocumentFilters = {
  search: string;
  /** "current" hides documents that a newer upload replaced. */
  review: ReviewState | "current";
  processing: ProcessingState | "";
  type: string;
  ownerId: string;
  needsAttention: boolean;
  page: number;
};

const rowSchema = z.object({
  id: z.string(),
  application_id: z.string(),
  reference_no: z.number(),
  customer_name: z.string(),
  document_label: z.string(),
  original_name: z.string(),
  uploaded_at: z.string(),
  review: z.enum(REVIEW_STATES),
  processing: z.enum(PROCESSING_STATES),
  typed_by_hand: z.boolean(),
  unreviewed_values: z.number(),
  serious: z.number(),
  other_problems: z.number(),
  attention: z.number(),
  reviewer_name: z.string().nullable(),
  owner_name: z.string(),
  file_removed: z.boolean(),
});
export type DocumentRow = z.infer<typeof rowSchema>;

/** Documents of a closed application are not work, so they count nowhere. The Overview and Analytics leave them out too. */
const ACTIVE = ["open", "on_hold"] as const;
/** Joins the application, to filter on its status. Named, because an application also points at its evidence document. */
const WITH_APPLICATION = "applications!documents_org_id_application_id_fkey!inner(status)";

/** Documents the member may see: what needs attention first, then the oldest upload. */
export async function listDocuments(filters: DocumentFilters) {
  const supabase = await createClient();
  // These lists are work to do. The others are for looking something up, closed applications included.
  const work = filters.review === "pending_review" || filters.review === "rejected" || filters.needsAttention;
  let query = supabase
    .from("document_list")
    .select([...Object.keys(rowSchema.shape), WITH_APPLICATION].join(", "), { count: "exact" })
    .order("attention", { ascending: false })
    .order("uploaded_at")
    .order("id")
    .range((filters.page - 1) * DOCUMENT_PAGE_SIZE, filters.page * DOCUMENT_PAGE_SIZE - 1);
  if (work) query = query.in("applications.status", ACTIVE);
  if (filters.search) query = query.like("search_text", containsPattern(filters.search));
  query = filters.review === "current" ? query.neq("review", "superseded") : query.eq("review", filters.review);
  if (filters.processing) query = query.eq("processing", filters.processing);
  if (filters.type) query = query.eq("document_type", filters.type);
  if (filters.ownerId) query = query.eq("owner_id", filters.ownerId);
  if (filters.needsAttention) query = query.gt("attention", 0);
  const { data, error, count } = await query;
  // PGRST103: the page is past the end, for example after a filter change.
  if (error && error.code !== "PGRST103") throw new Error("Could not load the documents", { cause: error });
  return { documents: z.array(rowSchema).parse(data ?? []), total: count ?? 0 };
}

/** The figures above the list. Each counts exactly what its link shows. */
export async function countDocuments() {
  const supabase = await createClient();
  const count = () =>
    supabase
      .from("document_list")
      .select(`id, ${WITH_APPLICATION}`, { count: "exact", head: true })
      .in("applications.status", ACTIVE);
  const results = await Promise.all([
    count().eq("review", "pending_review"),
    count().neq("review", "superseded").gt("attention", 0),
    count().eq("review", "pending_review").eq("processing", "uploaded"),
    count().eq("review", "rejected"),
  ]);
  for (const { error } of results) if (error) throw new Error("Could not count the documents", { cause: error });
  const [toReview, needAttention, notRead, rejected] = results.map((result) => result.count ?? 0);
  return { toReview, needAttention, notRead, rejected };
}

export async function listDocumentTypes(): Promise<{ value: string; label: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("document_types").select("value:code, label").order("label");
  if (error) throw new Error("Could not load the document types", { cause: error });
  return data;
}
