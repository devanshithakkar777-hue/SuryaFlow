import "server-only";
import { z } from "zod";
import { formatReference } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { changesOf, ENTITIES_WITH_CHANGES, KINDS_WITH_CHANGES, peopleIn, type AuditRow, type Change } from "./changes";

type Client = Awaited<ReturnType<typeof createClient>>;

const ACTIVITY_VERBS = {
  stage_recorded: "recorded stage",
  stage_moved_back: "moved back to",
  stage_imported: "caught up to",
  document_uploaded: "uploaded",
  document_verified: "verified",
  document_rejected: "rejected",
  document_reopened: "reopened the review of",
  task_created: "added task",
  task_completed: "completed task",
  task_started: "started task",
  task_blocked: "marked as blocked",
  task_noted: "added a note to",
  task_reopened: "reopened task",
  task_cancelled: "cancelled task",
  task_assigned: "changed who does",
  task_rescheduled: "changed the dates of",
  task_accepted: "accepted the work on",
  status_changed: "changed status to",
  details_updated: "changed the application details",
  equipment_recorded: "recorded equipment:",
  equipment_changed: "changed equipment:",
  equipment_removed: "removed equipment:",
  note_added: "added a note:",
  message_prepared: "prepared a customer message:",
  message_sent: "recorded a customer message as sent:",
  message_sent_withdrawn: "took back the sent record of",
} as const;

const activityRowSchema = z.object({
  application_id: z.string(),
  at: z.string(),
  actor_id: z.string(),
  kind: z.enum(Object.keys(ACTIVITY_VERBS) as [keyof typeof ACTIVITY_VERBS]),
  detail: z.string(),
});

export type ActivityItem = {
  key: string;
  kind: keyof typeof ACTIVITY_VERBS;
  at: string;
  actor: string;
  action: string;
  detail: string;
  /** Previous and new values. Empty for entries that replace nothing. */
  changes: Change[];
  applicationId: string;
  reference: string;
  customerName: string;
};

/** Audit rows behind these entries. The access rules return none to technicians. */
async function loadChanges(supabase: Client, rows: z.infer<typeof activityRowSchema>[]): Promise<AuditRow[]> {
  const changed = rows.filter((row) => KINDS_WITH_CHANGES.includes(row.kind));
  if (changed.length === 0) return [];
  const { data, error } = await supabase
    .from("audit_log")
    .select("at, application_id, entity, before, after")
    .eq("action", "update")
    .in("entity", ENTITIES_WITH_CHANGES)
    .in("application_id", [...new Set(changed.map((row) => row.application_id))])
    // The entries come newest first.
    .gte("at", changed.at(-1)!.at)
    .lte("at", changed[0].at)
    .order("at", { ascending: false })
    .limit(1000);
  if (error) throw new Error("Could not load recent activity", { cause: error });
  return data as AuditRow[];
}

/** What people did, newest first, across all applications or on one. */
export async function listActivity({ applicationId, limit }: { applicationId?: string; limit: number }) {
  const supabase = await createClient();
  let query = supabase
    .from("application_activity")
    .select("application_id, at, actor_id, kind, detail")
    .order("at", { ascending: false })
    .limit(limit);
  if (applicationId) query = query.eq("application_id", applicationId);
  const { data, error } = await query;
  if (error) throw new Error("Could not load recent activity", { cause: error });
  const rows = z.array(activityRowSchema).parse(data);
  if (rows.length === 0) return [];

  const audit = await loadChanges(supabase, rows);
  const [applications, people] = await Promise.all([
    supabase
      .from("applications")
      .select("id, reference_no, customers(full_name)")
      .in("id", [...new Set(rows.map((row) => row.application_id))]),
    supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", [...new Set([...rows.map((row) => row.actor_id), ...peopleIn(audit)])]),
  ]);
  if (applications.error) throw new Error("Could not load recent activity", { cause: applications.error });
  if (people.error) throw new Error("Could not load recent activity", { cause: people.error });
  const applicationById = new Map(applications.data.map((application) => [application.id, application]));
  const nameById = new Map(people.data.map((person) => [person.id, person.full_name]));

  const nameOf = (id: string) => nameById.get(id) ?? "Former member";

  return rows.flatMap((row): ActivityItem[] => {
    const application = applicationById.get(row.application_id);
    if (!application) return [];
    const changes = changesOf(row, audit, nameOf);
    // The recorded detail of this kind is only the names of the columns.
    const detail = row.kind === "details_updated" ? (changes.length > 0 ? "" : `(${row.detail})`) : row.detail;
    return [
      {
        key: `${row.kind}-${row.application_id}-${row.at}-${row.detail}`,
        kind: row.kind,
        at: row.at,
        actor: nameOf(row.actor_id),
        action: ACTIVITY_VERBS[row.kind],
        detail,
        changes,
        applicationId: row.application_id,
        reference: formatReference(application.reference_no),
        customerName: application.customers.full_name,
      },
    ];
  });
}
