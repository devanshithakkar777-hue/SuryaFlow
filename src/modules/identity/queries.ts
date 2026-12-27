import "server-only";
import { createClient } from "@/lib/supabase/server";
import { describeMemberEvent } from "./member-history";

export async function listTeam() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active")
    .order("is_active", { ascending: false })
    .order("full_name");
  if (error) throw new Error("Could not load the team", { cause: error });
  return data;
}

/** Active people as select options. The office list leaves out technicians. */
export async function listPeopleOptions() {
  const team = await listTeam();
  return team
    .filter((person) => person.is_active)
    .map((person) => ({ value: person.id, label: person.full_name, role: person.role }));
}

export async function listOfficeOptions() {
  return (await listPeopleOptions()).filter((person) => person.role !== "field");
}

/** A colleague with the work they hold now. Null when there is no such member in this company. */
export async function getTeamMember(id: string) {
  const supabase = await createClient();
  const exact = { count: "exact", head: true } as const;
  const [member, tasks, applications] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, role, is_active, created_at").eq("id", id).maybeSingle(),
    supabase.from("tasks").select("id", exact).eq("assignee_id", id).in("status", ["open", "in_progress", "blocked"]),
    supabase.from("applications").select("id", exact).eq("owner_id", id).in("status", ["open", "on_hold"]),
  ]);
  const error = member.error ?? tasks.error ?? applications.error;
  if (error) throw new Error("Could not load the team member", { cause: error });
  return member.data && { ...member.data, tasks: tasks.count ?? 0, applications: applications.count ?? 0 };
}

const HISTORY_SIZE = 50;

/** Who changed what about a member, newest first. Row-level security gives it to owners only. */
export async function listMemberHistory(id: string) {
  const supabase = await createClient();
  const [log, team] = await Promise.all([
    supabase
      .from("audit_log")
      .select("id, action, actor_id, before, after, at")
      .eq("entity", "profiles")
      .eq("entity_id", id)
      .order("id", { ascending: false })
      .limit(HISTORY_SIZE),
    listTeam(),
  ]);
  if (log.error) throw new Error("Could not load the history", { cause: log.error });
  const names = new Map(team.map((person) => [person.id, person.full_name]));
  return log.data.flatMap((entry) => {
    const text = describeMemberEvent(entry);
    const actor = (entry.actor_id && names.get(entry.actor_id)) ?? "SuryaFlow setup";
    return text ? [{ id: entry.id, at: entry.at, actor, text }] : [];
  });
}
