/** Automatic tasks and the task list, with real sessions against the local Supabase stack. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomBytes, randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import type { StaffRole } from "@/modules/identity/roles";
import { addDays } from "@/modules/analytics/filters";

type Client = SupabaseClient<Database>;
type Who = "owner" | "coordinator" | "field" | "outsider";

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
  const email = `auto-${key}-${run}@test.local`;
  const password = "local-test-password";
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;
  await admin.from("profiles").insert({ id, org_id: org, full_name: `Auto ${key}`, email, role }).throwOnError();
  const client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
  const session = await client.auth.signInWithPassword({ email, password });
  if (session.error) throw session.error;
  people[key] = { id, client };
}

let connection = Number(`4${Date.now().toString().slice(-9)}0`);
async function newApplication() {
  const { client } = people.owner;
  const customer = must(await client.rpc("save_customer", { p_full_name: `Auto Customer ${run}`, p_phone: "9876543210" }));
  return must(
    await client.rpc("create_application", {
      p_customer_id: customer, p_scheme_code: "PMSG", p_utility_code: "MGVCL",
      p_consumer_number: String(connection++), p_site_address: "1 Test Road", p_site_city: "Anand",
      p_site_pincode: "388001", p_capacity_kwp: 3, p_financing: "self", p_owner_id: people.coordinator.id,
    }),
  );
}
async function upload(applicationId: string, type: string) {
  const id = randomUUID();
  await people.owner.client
    .rpc("register_document", {
      p_id: id, p_application_id: applicationId, p_document_type: type,
      p_storage_path: `${orgId}/${applicationId}/${id}.pdf`, p_original_name: "file.pdf", p_mime_type: "application/pdf",
      p_size_bytes: 10, p_sha256: randomBytes(32).toString("hex"),
    })
    .throwOnError();
  return id;
}
const reject = (id: string) =>
  people.coordinator.client
    .rpc("review_document", { p_document_id: id, p_decision: "rejected", p_reason: "Too dark to read" })
    .throwOnError();
const syncProblem = (applicationId: string, documentId: string, signatures: string[]) =>
  admin
    .rpc("sync_rule_findings", {
      p_org_id: orgId, p_application_id: applicationId,
      p_findings: signatures.map((signature) => ({
        document_id: documentId, related_document_id: null, run_id: null, code: "name_mismatch",
        severity: "blocker", message: "The names differ.", details: { signature },
      })),
    })
    .throwOnError();
const tasksOf = async (applicationId: string, rule: string) =>
  must(await admin.from("tasks").select("*").eq("application_id", applicationId).eq("rule", rule).order("created_at"));

beforeAll(async () => {
  const org = async (name: string) =>
    must(await admin.from("organisations").insert({ name: `${name} ${run}` }).select("id").single()).id;
  orgId = await org("Auto");
  const other = await org("Auto other");
  await Promise.all([
    addPerson("owner", orgId, "owner"), addPerson("coordinator", orgId, "coordinator"),
    addPerson("field", orgId, "field"), addPerson("outsider", other, "owner"),
  ]);
});

describe("automatic tasks", () => {
  it("asks for the first documents once, and closes when all are added", async () => {
    const id = await newApplication();
    const [task, ...more] = await tasksOf(id, "collect_documents");
    expect(more).toEqual([]);
    expect(task).toMatchObject({ status: "open", assignee_id: people.coordinator.id, created_by: null, due_on: addDays(today, 2) });
    expect(task.instructions).toContain("Electricity bill");
    await upload(id, "electricity_bill");
    await upload(id, "identity_proof");
    expect((await tasksOf(id, "collect_documents"))[0].status).toBe("open");
    await upload(id, "bank_proof");
    const after = await tasksOf(id, "collect_documents");
    expect(after).toHaveLength(1);
    // Closed, but nobody is said to have done it.
    expect(after[0]).toMatchObject({ status: "cancelled", completed_by: null });
    const history = must(await people.owner.client.from("task_events").select("kind, actor_id, reason").eq("task_id", task.id).order("id"));
    expect(history).toMatchObject([
      { kind: "created", actor_id: null },
      { kind: "status", actor_id: null, reason: "Closed automatically: every document needed next has been added." },
    ]);
    const activity = must(await people.owner.client.from("application_activity").select("kind").eq("application_id", id));
    expect(activity.filter((row) => row.kind?.startsWith("task_"))).toEqual([]);
  });

  it("asks for a new file after each rejection, and closes when it arrives", async () => {
    const id = await newApplication();
    await reject(await upload(id, "electricity_bill"));
    expect(await tasksOf(id, "replace_document")).toMatchObject([
      { status: "open", title: "Replace the rejected Electricity bill", instructions: "Reason: Too dark to read" },
    ]);
    const second = await upload(id, "electricity_bill");
    expect((await tasksOf(id, "replace_document")).map((task) => task.status)).toEqual(["cancelled"]);
    await reject(second);
    expect((await tasksOf(id, "replace_document")).map((task) => task.status)).toEqual(["cancelled", "open"]);
  });

  it("raises one task for each document with a serious problem, however often the check runs", async () => {
    const id = await newApplication();
    const bill = await upload(id, "electricity_bill");
    await syncProblem(id, bill, ["one", "two"]);
    await Promise.all([syncProblem(id, bill, ["one", "two"]), syncProblem(id, bill, ["one", "two"])]);
    // The first finding is replaced by another in one transaction.
    await syncProblem(id, bill, ["three"]);
    expect((await tasksOf(id, "resolve_problem")).map((task) => task.status)).toEqual(["open"]);
    await syncProblem(id, bill, []);
    expect((await tasksOf(id, "resolve_problem")).map((task) => task.status)).toEqual(["cancelled"]);
    await syncProblem(id, bill, ["four"]);
    expect((await tasksOf(id, "resolve_problem")).map((task) => task.status)).toEqual(["cancelled", "open"]);
  });

  it("does not bring back a task that a person closed for the same cause", async () => {
    const id = await newApplication();
    const bill = await upload(id, "electricity_bill");
    await syncProblem(id, bill, ["one"]);
    const [task] = await tasksOf(id, "resolve_problem");
    const cancel = (note?: string) =>
      people.coordinator.client.rpc("set_task_status", { p_id: task.id, p_status: "cancelled", p_note: note });
    expect((await cancel()).error?.message).toContain("no longer needed");
    expect((await cancel("Customer will visit")).error).toBeNull();
    await upload(id, "identity_proof");
    await syncProblem(id, bill, ["one"]);
    expect(await tasksOf(id, "resolve_problem")).toHaveLength(1);
  });

  it("adds nothing to a closed application", async () => {
    const id = await newApplication();
    const bill = await upload(id, "electricity_bill");
    must(await people.owner.client.rpc("set_application_status", { p_id: id, p_status: "withdrawn", p_reason: "Customer left" }));
    await syncProblem(id, bill, ["one"]);
    expect(await tasksOf(id, "resolve_problem")).toEqual([]);
  });

  it("survives files added at the same moment", async () => {
    const id = await newApplication();
    await Promise.all(["electricity_bill", "identity_proof", "bank_proof"].map((type) => upload(id, type)));
    expect((await tasksOf(id, "collect_documents")).map((task) => task.status)).toEqual(["cancelled"]);
  });
});

describe("the task list", () => {
  it("counts each view, and shows nothing to technicians or other companies", async () => {
    const id = await newApplication();
    const add = (args: object) =>
      people.owner.client.rpc("save_task", { p_application_id: id, p_title: "Listed task", ...args }).throwOnError();
    const counts = async (who: Who) => must(await people[who].client.from("task_counts").select("*").single());
    const before = await counts("coordinator");
    await add({ p_assignee_id: people.coordinator.id, p_due_on: today });
    await add({ p_due_on: addDays(today, 3) });
    await add({ p_assignee_id: people.field.id });
    const after = await counts("coordinator");
    const change = Object.fromEntries(Object.entries(after).map(([key, value]) => [key, value! - before[key as keyof typeof before]!]));
    expect(change).toEqual({ unfinished: 3, mine: 1, needs_owner: 1, overdue: 0, due_soon: 1, blocked: 0, review: 0 });
    for (const who of ["field", "outsider"] as const) {
      expect((await counts(who)).unfinished).toBe(0);
      expect(must(await people[who].client.from("task_list").select("id").eq("application_id", id))).toEqual([]);
    }
  });
});
