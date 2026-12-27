import type { SupabaseClient } from "@supabase/supabase-js";
import { formatDate, formatReference } from "@/lib/format";
import type { Database } from "@/lib/supabase/database.types";
import { applicationFacts, type ApplicationFacts } from "@/modules/communications/facts";
import type { MessageCategory } from "@/modules/communications/labels";
import { draftWarnings, whyUnavailable } from "@/modules/communications/templates";
import type { Scope } from "./scope";

// Definition in words: docs/product/overview.md. The query runs with the member's own session.
type Db = SupabaseClient<Database>;
const PAGE = 1000;
const MESSAGE_CHUNK = 50;

/** What a customer can be told, in the order staff should tell it. */
const CATEGORIES = ["document_replacement", "document_request", "progress_update"] as const;
type UpdateCategory = (typeof CATEGORIES)[number];

/** Messages that also tell the customer where the application stands. */
const TELLS_PROGRESS: readonly MessageCategory[] = [
  "progress_update",
  "installation_follow_up",
  "delay_acknowledgement",
];

export type UpdateCandidate = {
  category: UpdateCategory;
  detail: string;
  /** When this became worth telling. An earlier message does not count. */
  since: string;
};

type CandidateInput = {
  facts: ApplicationFacts;
  /** The first stage is our own registration, which is no news for the customer. */
  isFirstStage: boolean;
  stageRecordedAt: string | null;
  createdAt: string;
  rejectedAt: string | null;
};

/**
 * What this customer can be told now, by the same rules as the message page. `unconfirmed` is true when the
 * only news is a stage that staff should check first.
 */
export function updateCandidates(input: CandidateInput): { candidates: UpdateCandidate[]; unconfirmed: boolean } {
  const { facts } = input;
  // Warnings about a missing office number belong to the message page, not to one application.
  const message = { customerFirstName: "", installerName: "", contactPhone: "set", application: facts };
  const stageSince = input.stageRecordedAt ?? input.createdAt;
  const candidates: UpdateCandidate[] = [];
  if (!whyUnavailable("document_replacement", message)) {
    candidates.push({
      category: "document_replacement",
      detail: facts.documentsToReplace.join("; "),
      since: input.rejectedAt ?? stageSince,
    });
  }
  if (!whyUnavailable("document_request", message)) {
    candidates.push({ category: "document_request", detail: facts.documentsMissing.join("; "), since: stageSince });
  }
  const hasNews = !input.isFirstStage && input.stageRecordedAt !== null;
  const safe = draftWarnings("progress_update", message).length === 0;
  if (hasNews && safe) {
    const on = facts.stage.reachedOn ? `, ${formatDate(facts.stage.reachedOn)}` : "";
    candidates.push({ category: "progress_update", detail: `${facts.stage.label}${on}`, since: stageSince });
  }
  return { candidates, unconfirmed: hasNews && !safe };
}

export type KnownMessage = {
  id: string;
  category: MessageCategory;
  status: string;
  reviewedAt: string;
  caseChangedSince: boolean;
};

/** The first thing the customer has not been told, with a message that is ready for it if there is one. */
export function nextUpdate(candidates: UpdateCandidate[], messages: KnownMessage[]) {
  for (const candidate of candidates) {
    const about = messages.filter(
      (message) =>
        Date.parse(message.reviewedAt) >= Date.parse(candidate.since) &&
        (candidate.category === "progress_update"
          ? TELLS_PROGRESS.includes(message.category)
          : message.category === candidate.category),
    );
    if (about.some((message) => message.status === "recorded_sent")) continue;
    // A message written before the case changed may be out of date, so it is written again.
    const ready = about.find((message) => !message.caseChangedSince);
    return { ...candidate, messageId: ready?.id ?? null };
  }
  return null;
}

export type CustomerUpdate = {
  applicationId: string;
  reference: string;
  customerName: string;
  category: UpdateCategory;
  detail: string;
  /** A reviewed message that nobody has recorded as sent yet. */
  messageId: string | null;
};

/** Open applications whose customer can be told something today, and how many need a check first. */
export async function listCustomersToUpdate(
  db: Db,
  { memberId }: Scope,
): Promise<{ updates: CustomerUpdate[]; unconfirmed: number }> {
  const versions = await db
    .from("scheme_versions")
    .select(
      `id, scheme_stages(id, code, label, position, actor, is_official, is_skippable, deadline_note),
       scheme_document_requirements(document_type, required_for_stage, basis, note, document_types(label, from_customer))`,
    )
    .order("position", { referencedTable: "scheme_stages" });
  if (versions.error) throw new Error("Could not load the scheme rules", { cause: versions.error });
  const versionOf = new Map(versions.data.map((version) => [version.id, version]));

  type Found = { row: { id: string; reference_no: number; customers: { full_name: string } }; candidates: UpdateCandidate[] };
  const found: Found[] = [];
  let unconfirmed = 0;
  for (let from = 0; ; from += PAGE) {
    let query = db
      .from("applications")
      .select(
        `id, reference_no, status, current_stage_id, scheme_version_id, created_at, customers(full_name),
         stage_events(to_stage_id, occurred_on, evidence_document_id, recorded_at),
         documents!documents_org_id_application_id_fkey(document_type, status, reviewed_at,
           findings!findings_document_fkey(severity, status))`,
      )
      .eq("status", "open")
      .neq("documents.status", "superseded")
      .order("recorded_at", { referencedTable: "stage_events", ascending: false })
      .order("id")
      .range(from, from + PAGE - 1);
    if (memberId) query = query.eq("owner_id", memberId);
    const { data, error } = await query;
    if (error) throw new Error("Could not load the customers to update", { cause: error });
    for (const row of data) {
      const version = versionOf.get(row.scheme_version_id);
      if (!version) continue;
      const rejected = row.documents.filter((document) => document.status === "rejected" && document.reviewed_at);
      const result = updateCandidates({
        facts: applicationFacts({ ...row, scheme_versions: version, events: row.stage_events }),
        isFirstStage: version.scheme_stages[0]?.id === row.current_stage_id,
        stageRecordedAt: row.stage_events.find((event) => event.to_stage_id === row.current_stage_id)?.recorded_at ?? null,
        createdAt: row.created_at,
        rejectedAt: rejected.map((document) => document.reviewed_at!).sort().at(-1) ?? null,
      });
      if (result.unconfirmed) unconfirmed += 1;
      if (result.candidates.length > 0) found.push({ row, candidates: result.candidates });
    }
    if (data.length < PAGE) break;
  }

  const messagesOf = new Map<string, KnownMessage[]>();
  const chunks = Array.from({ length: Math.ceil(found.length / MESSAGE_CHUNK) }, (_, index) =>
    found.slice(index * MESSAGE_CHUNK, (index + 1) * MESSAGE_CHUNK).map(({ row }) => row.id),
  );
  const loaded = await Promise.all(
    chunks.map((ids) =>
      db
        .from("customer_message_list")
        .select("id, application_id, category, status, reviewed_at, case_changed_since")
        .in("application_id", ids)
        .order("reviewed_at", { ascending: false }),
    ),
  );
  for (const { data, error } of loaded) {
    if (error) throw new Error("Could not load the customer messages", { cause: error });
    for (const row of data) {
      // Postgres reports every view column as nullable.
      if (!row.id || !row.application_id || !row.category || !row.status || !row.reviewed_at) continue;
      const message = {
        id: row.id,
        category: row.category,
        status: row.status,
        reviewedAt: row.reviewed_at,
        caseChangedSince: row.case_changed_since ?? false,
      };
      messagesOf.set(row.application_id, [...(messagesOf.get(row.application_id) ?? []), message]);
    }
  }

  const updates = found.flatMap(({ row, candidates }) => {
    const update = nextUpdate(candidates, messagesOf.get(row.id) ?? []);
    if (!update) return [];
    const { since, category, detail, messageId } = update;
    const item: CustomerUpdate = {
      applicationId: row.id,
      reference: formatReference(row.reference_no),
      customerName: row.customers.full_name,
      category,
      detail,
      messageId,
    };
    return [{ since, item }];
  });
  // Messages that only wait to be sent come first, then whoever has waited longest.
  updates.sort(
    (a, b) =>
      Number(b.item.messageId !== null) - Number(a.item.messageId !== null) ||
      CATEGORIES.indexOf(a.item.category) - CATEGORIES.indexOf(b.item.category) ||
      Date.parse(a.since) - Date.parse(b.since),
  );
  return { updates: updates.map(({ item }) => item), unconfirmed };
}
