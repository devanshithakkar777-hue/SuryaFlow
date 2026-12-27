/** Messages inside the app, with real sessions against the local Supabase stack. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import type { StaffRole } from "@/modules/identity/roles";
import { addDays } from "@/modules/analytics/filters";

type Client = SupabaseClient<Database>;
type Who = "owner" | "coordinator" | "field" | "field2" | "outsider";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("These tests only run against a local Supabase.");
}
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin: Client = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY ?? "", options);
const run = randomUUID().slice(0, 8);
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  if (result.data == null) throw new Error("Expected data");
  return result.data;
}

const people = {} as Record<Who, { id: string; client: Client }>;
let orgId: string;

async function addPerson(key: Who, org: string, role: StaffRole) {
  const email = `note-${key}-${run}@test.local`;
  const password = "local-test-password";
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;
  await admin.from("profiles").insert({ id, org_id: org, full_name: `Note ${key}`, email, role }).throwOnError();
  const client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
  const session = await client.auth.signInWithPassword({ email, password });
  if (session.error) throw session.error;
  people[key] = { id, client };
}

let connection = Number(`5${Date.now().toString().slice(-9)}0`);
async function newApplication() {
  const { client } = people.owner;
  const customer = must(await client.rpc("save_customer", { p_full_name: `Note Customer ${run}`, p_phone: "9876543210" }));
  return must(
    await client.rpc("create_application", {
      p_customer_id: customer, p_scheme_code: "PMSG", p_utility_code: "MGVCL",
      p_consumer_number: String(connection++), p_site_address: "1 Test Road", p_site_city: "Anand",
      p_site_pincode: "388001", p_capacity_kwp: 3, p_financing: "self", p_owner_id: people.coordinator.id,
    }),
  );
}

const inbox = async (who: Who, taskId: string) =>
  must(await people[who].client.from("notifications").select("id, kind, title, read_at").eq("task_id", taskId).order("id"));
const kinds = async (who: Who, taskId: string) => (await inbox(who, taskId)).map((message) => message.kind);
type TaskArgs = Partial<Database["public"]["Functions"]["save_task"]["Args"]>;
const save = async (applicationId: string, args: TaskArgs = {}) =>
  must(
    await people.coordinator.client.rpc("save_task", {
      p_application_id: applicationId, p_title: "Fit the panels", p_assignee_id: people.field.id, ...args,
    }),
  );
const move = async (who: Who, id: string, status: Database["public"]["Enums"]["task_status"], note?: string) => {
  await people[who].client.rpc("set_task_status", { p_id: id, p_status: status, p_note: note }).throwOnError();
};

beforeAll(async () => {
  const org = async (name: string) =>
    must(await admin.from("organisations").insert({ name: `${name} ${run}` }).select("id").single()).id;
  orgId = await org("Note");
  const other = await org("Note other");
  await Promise.all([
    addPerson("owner", orgId, "owner"), addPerson("coordinator", orgId, "coordinator"),
    addPerson("field", orgId, "field"), addPerson("field2", orgId, "field"), addPerson("outsider", other, "owner"),
  ]);
});

describe("notifications", () => {
  it("tells the technician about a new task, and nobody else", async () => {
    const id = await save(await newApplication());
    expect(await inbox("field", id)).toMatchObject([{ kind: "task_assigned", title: "Fit the panels", read_at: null }]);
    for (const who of ["owner", "coordinator", "field2", "outsider"] as const) expect(await inbox(who, id)).toEqual([]);
  });

  it("sends one message for one save, whatever it changed, and none for a save without news", async () => {
    const applicationId = await newApplication();
    const id = await save(applicationId);
    const dates = { p_id: id, p_due_on: addDays(today, 2), p_visit_on: addDays(today, 1) };
    await save(applicationId, dates);
    await save(applicationId, dates);
    expect(await kinds("field", id)).toEqual(["task_assigned", "task_rescheduled"]);
    await save(applicationId, { ...dates, p_visit_on: today, p_assignee_id: people.field2.id });
    expect(await kinds("field", id)).toEqual(["task_assigned", "task_rescheduled", "task_moved"]);
    expect(await kinds("field2", id)).toEqual(["task_assigned"]);
  });

  it("tells the person who looks after the case about blocked and finished work, once each", async () => {
    const id = await save(await newApplication());
    await move("field", id, "blocked", "Gate locked");
    await move("field", id, "blocked", "Gate locked");
    await move("field", id, "in_progress");
    await move("field", id, "done", "All fitted");
    const messages = await inbox("coordinator", id);
    expect(messages.map((message) => message.kind)).toEqual(["task_blocked", "task_to_check"]);
    // The note stays with the task.
    expect(JSON.stringify(messages)).not.toContain("Gate locked");
    expect(await inbox("owner", id)).toEqual([]);
    await people.coordinator.client.rpc("review_task", { p_id: id, p_accept: false, p_reason: "One photo is missing" }).throwOnError();
    expect(await kinds("field", id)).toEqual(["task_assigned", "task_returned"]);
  });

  it("tells the owners when the person who looked after the case has left", async () => {
    const id = await save(await newApplication());
    await admin.from("profiles").update({ is_active: false }).eq("id", people.coordinator.id).throwOnError();
    try {
      await move("field", id, "blocked", "Gate locked");
    } finally {
      await admin.from("profiles").update({ is_active: true }).eq("id", people.coordinator.id).throwOnError();
    }
    expect(await kinds("owner", id)).toEqual(["task_blocked"]);
    expect(await inbox("coordinator", id)).toEqual([]);
  });

  it("marks only the caller's own message as read, and the work stays as it is", async () => {
    const id = await save(await newApplication());
    await move("field", id, "blocked", "Gate locked");
    const [message] = await inbox("coordinator", id);
    for (const who of ["field", "owner", "outsider"] as const) {
      await people[who].client.rpc("mark_notifications_read", { p_id: message.id }).throwOnError();
      await people[who].client.rpc("mark_notifications_read").throwOnError();
    }
    expect((await inbox("coordinator", id))[0].read_at).toBeNull();
    await people.coordinator.client.rpc("mark_notifications_read", { p_id: message.id }).throwOnError();
    const [read] = await inbox("coordinator", id);
    expect(read.read_at).not.toBeNull();
    await people.coordinator.client.rpc("mark_notifications_read").throwOnError();
    expect((await inbox("coordinator", id))[0].read_at).toBe(read.read_at);
    expect(must(await admin.from("tasks").select("status").eq("id", id).single()).status).toBe("blocked");
  });

  it("cannot be written or erased by anyone signed in", async () => {
    const id = await save(await newApplication());
    const { client } = people.field;
    expect((await client.from("notifications").update({ title: "Changed" }).eq("task_id", id)).error).not.toBeNull();
    expect((await client.from("notifications").delete().eq("task_id", id)).error).not.toBeNull();
    const anonymous = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
    expect((await anonymous.from("notifications").select("id")).error).not.toBeNull();
    expect((await anonymous.rpc("mark_notifications_read")).error).not.toBeNull();
  });
});
