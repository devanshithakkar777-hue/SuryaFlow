import "server-only";
import { z } from "zod";
import { formatReference } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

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
  details_updated: "changed",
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
  applicationId: string;
  reference: string;
  customerName: string;
};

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

  const [applications, people] = await Promise.all([
    supabase
      .from("applications")
      .select("id, reference_no, customers(full_name)")
      .in("id", [...new Set(rows.map((row) => row.application_id))]),
    supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", [...new Set(rows.map((row) => row.actor_id))]),
  ]);
  if (applications.error) throw new Error("Could not load recent activity", { cause: applications.error });
  if (people.error) throw new Error("Could not load recent activity", { cause: people.error });
  const applicationById = new Map(applications.data.map((application) => [application.id, application]));
  const nameById = new Map(people.data.map((person) => [person.id, person.full_name]));

  return rows.flatMap((row): ActivityItem[] => {
    const application = applicationById.get(row.application_id);
    if (!application) return [];
    return [
      {
        key: `${row.kind}-${row.application_id}-${row.at}-${row.detail}`,
        kind: row.kind,
        at: row.at,
        actor: nameById.get(row.actor_id) ?? "Former member",
        action: ACTIVITY_VERBS[row.kind],
        detail: row.detail,
        applicationId: row.application_id,
        reference: formatReference(application.reference_no),
        customerName: application.customers.full_name,
      },
    ];
  });
}
