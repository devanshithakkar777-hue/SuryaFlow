/** Rules for working a case, checked with real sessions against the local Supabase stack. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createHash, randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { findMissingUpdates } from "@/lib/supabase/required-updates";
import type { StaffRole } from "@/modules/identity/roles";

type Client = SupabaseClient<Database>;
type RecordStage = Database["public"]["Functions"]["record_stage"]["Args"];

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("Case tests only run against a local Supabase.");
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

const people = {} as Record<StaffRole | "outsider", { id: string; client: Client }>;
const stageId = new Map<string, string>();
let orgId: string;
let customerId: string;

async function addPerson(key: StaffRole | "outsider", org: string, role: StaffRole) {
  const email = `case-${key}-${run}@test.local`;
  const password = "local-test-password";
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;
  const profile = await admin.from("profiles").insert({ id, org_id: org, full_name: `Case ${key}`, email, role });
  if (profile.error) throw profile.error;
  const client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
  const session = await client.auth.signInWithPassword({ email, password });
  if (session.error) throw session.error;
  people[key] = { id, client };
}

let connection = 10_000_000_000;
const details = () => ({
  p_utility_code: "MGVCL",
  p_consumer_number: String(connection++),
  p_site_address: "1 Test Road",
  p_site_city: "Anand",
  p_site_pincode: "388001",
  p_capacity_kwp: 3,
  p_financing: "self" as const,
  p_owner_id: people.coordinator.id,
});

async function newApplication(): Promise<string> {
  return must(
    await people.office_admin.client.rpc("create_application", {
      p_customer_id: customerId,
      p_scheme_code: "PMSG",
      ...details(),
    }),
  );
}

async function addDocument(applicationId: string, type: string, status: "verified" | "pending_review" = "verified") {
  const verified = status === "verified";
  const row = await admin
    .from("documents")
    .insert({
      org_id: orgId,
      application_id: applicationId,
      document_type: type,
      storage_path: `${orgId}/${randomUUID()}.pdf`,
      original_name: `${type}.pdf`,
      mime_type: "application/pdf",
      size_bytes: 10,
      sha256: createHash("sha256").update(randomUUID()).digest("hex"),
      status,
      uploaded_by: people.owner.id,
      reviewed_by: verified ? people.coordinator.id : null,
      reviewed_at: verified ? new Date().toISOString() : null,
    })
    .select("id")
    .single();
  return must(row).id;
}

async function record(who: StaffRole, id: string, from: string, to: string, extra: Partial<RecordStage> = {}) {
  const { error } = await people[who].client.rpc("record_stage", {
    p_application_id: id,
    p_expected_stage_id: stageId.get(from)!,
    p_to_stage_id: stageId.get(to)!,
    p_kind: "advance",
    p_occurred_on: today,
    p_source: "internal",
    p_note: "",
    ...extra,
  });
  return error?.message ?? null;
}

const currentStage = async (id: string) =>
  must(await admin.from("applications").select("current_stage_id, status").eq("id", id).single());

beforeAll(async () => {
  const orgs = must(
    await admin.from("organisations").insert([{ name: `Case ${run}` }, { name: `Other ${run}` }]).select("id"),
  );
  orgId = orgs[0].id;
  await Promise.all([
    ...(["owner", "office_admin", "coordinator", "field"] as const).map((role) => addPerson(role, orgId, role)),
    addPerson("outsider", orgs[1].id, "owner"),
  ]);
  for (const stage of must(await admin.from("scheme_stages").select("id, code"))) stageId.set(stage.code, stage.id);
  customerId = must(
    await people.office_admin.client.rpc("save_customer", {
      p_full_name: " Test Customer ",
      p_phone: "9876543210",
      p_email: "",
    }),
  );
}, 60_000);

describe("customers and applications", () => {
  it("lets office staff create and edit, and nobody else", async () => {
    const args = { p_id: customerId, p_full_name: "Test Customer", p_phone: "9876543211", p_email: "a@b.test" };
    expect((await people.coordinator.client.rpc("save_customer", args)).error).toBeNull();
    expect((await people.field.client.rpc("save_customer", args)).error?.code).toBe("42501");
    expect((await people.outsider.client.rpc("save_customer", args)).error?.message).toContain("not found");
  });

  it("starts an application at the first stage with a history entry", async () => {
    const id = await newApplication();
    expect((await currentStage(id)).current_stage_id).toBe(stageId.get("onboarded"));
    const events = must(
      await people.owner.client.from("stage_events").select("to_stage_id, recorded_by").eq("application_id", id),
    );
    expect(events).toEqual([{ to_stage_id: stageId.get("onboarded"), recorded_by: people.office_admin.id }]);
  });

  it("refuses a second live application for the same connection, and a technician as owner", async () => {
    const same = { p_customer_id: customerId, p_scheme_code: "PMSG", ...details() };
    must(await people.owner.client.rpc("create_application", same));
    expect((await people.owner.client.rpc("create_application", same)).error?.code).toBe("23505");
    const wrongOwner = { ...same, ...details(), p_owner_id: people.field.id };
    expect((await people.owner.client.rpc("create_application", wrongOwner)).error?.message).toContain("office member");
  });

  it("keeps the reason for every status change and guards completion", async () => {
    const id = await newApplication();
    const set = async (p_status: Database["public"]["Enums"]["application_status"], p_reason: string) =>
      (await people.coordinator.client.rpc("set_application_status", { p_id: id, p_status, p_reason })).error?.message;
    expect(await set("on_hold", " ")).toContain("reason");
    expect(await set("completed", "All done")).toContain("remaining stages");
    expect(await set("on_hold", "Customer travelling")).toBeUndefined();
    expect(await record("coordinator", id, "onboarded", "documents_ready")).toContain("Only an open application");
    expect(await set("open", "Customer is back")).toBeUndefined();
    const activity = must(
      await people.owner.client
        .from("application_activity")
        .select("detail")
        .eq("application_id", id)
        .eq("kind", "status_changed")
        .order("at"),
    );
    expect(activity.map((entry) => entry.detail)).toEqual(["on hold: Customer travelling", "open: Customer is back"]);
  });
});

describe("recording stages", () => {
  it("requires verified documents, then evidence and an outside source for an official stage", async () => {
    const id = await newApplication();
    await addDocument(id, "electricity_bill");
    await addDocument(id, "identity_proof");
    const bank = "Bank proof";
    expect(await record("coordinator", id, "onboarded", "documents_ready")).toContain(bank);
    await addDocument(id, "bank_proof", "pending_review");
    expect(await record("coordinator", id, "onboarded", "documents_ready")).toContain(bank);
    await addDocument(id, "bank_proof");
    expect(await record("office_admin", id, "onboarded", "documents_ready")).toBeNull();

    const portal = { p_source: "portal_screenshot" as const };
    expect(await record("coordinator", id, "documents_ready", "applied")).toContain("outside source");
    expect(await record("coordinator", id, "documents_ready", "applied", portal)).toContain("needs evidence");
    const other = await addDocument(await newApplication(), "stage_evidence");
    expect(
      await record("coordinator", id, "documents_ready", "applied", { ...portal, p_evidence_document_id: other }),
    ).toContain("not a current document of this application");
    const evidence = { ...portal, p_evidence_document_id: await addDocument(id, "stage_evidence", "pending_review") };
    expect(await record("office_admin", id, "documents_ready", "applied", evidence)).toContain("Only an owner");
    expect(await record("coordinator", id, "documents_ready", "vendor_selected", evidence)).toContain("in order");
    expect(
      await record("coordinator", id, "documents_ready", "applied", { ...evidence, p_occurred_on: "2020-01-01" }),
    ).toContain("before the current stage");
    expect(
      await record("coordinator", id, "documents_ready", "applied", { ...evidence, p_occurred_on: "2999-01-01" }),
    ).toContain("future");
    expect(await record("coordinator", id, "documents_ready", "applied", evidence)).toBeNull();

    // A colleague's stale page cannot overwrite the stage that was just recorded.
    expect(await record("owner", id, "documents_ready", "applied", evidence)).toContain("just changed");
    expect(await record("coordinator", id, "applied", "vendor_selected", evidence)).toBeNull();
    // Feasibility is optional, so it can be passed; the agreement document is still required.
    expect(await record("coordinator", id, "vendor_selected", "agreement_uploaded", evidence)).toContain("agreement");
    await addDocument(id, "vendor_agreement");
    expect(await record("coordinator", id, "vendor_selected", "agreement_uploaded", evidence)).toBeNull();

    expect(await record("coordinator", id, "agreement_uploaded", "applied", { p_kind: "move_back" })).toContain("note");
    const back = { p_kind: "move_back" as const, p_note: "Vendor changed by customer" };
    expect(await record("coordinator", id, "agreement_uploaded", "applied", back)).toBeNull();
    expect((await currentStage(id)).current_stage_id).toBe(stageId.get("applied"));
  });

  it("catches up a case that was already under way, only before it has moved here", async () => {
    const id = await newApplication();
    const past = { p_kind: "import" as const, p_source: "customer_confirmation" as const, p_occurred_on: "2026-12-01" };
    expect(await record("owner", id, "onboarded", "applied", past)).toContain("note");
    expect(await record("owner", id, "onboarded", "applied", { ...past, p_note: "From the old sheet" })).toBeNull();
    const back = { p_kind: "move_back" as const, p_note: "Entered by mistake" };
    expect(await record("owner", id, "applied", "onboarded", back)).toBeNull();
    expect(await record("owner", id, "onboarded", "applied", { ...past, p_note: "Again" })).toContain("Catching up");
  });

  it("is closed to technicians and other installers", async () => {
    const id = await newApplication();
    expect(await record("field", id, "onboarded", "documents_ready")).toContain("Office access");
    const { error } = await people.outsider.client.rpc("record_stage", {
      p_application_id: id,
      p_expected_stage_id: stageId.get("onboarded")!,
      p_to_stage_id: stageId.get("documents_ready")!,
      p_kind: "advance",
      p_occurred_on: today,
      p_source: "internal",
      p_note: "",
    });
    expect(error?.message).toContain("not found");
  });
});

describe("tasks", () => {
  const newTask = async (assignee: string, applicationId?: string) =>
    must(
      await people.coordinator.client.rpc("save_task", {
        p_application_id: applicationId ?? (await newApplication()),
        p_title: "Take roof photos",
        p_instructions: "",
        p_assignee_id: assignee,
        p_due_on: today,
      }),
    );
  const move = async (who: StaffRole, id: string, status: Database["public"]["Enums"]["task_status"], note = "") =>
    (await people[who].client.rpc("set_task_status", { p_id: id, p_status: status, p_note: note })).error?.message;

  it("lets a technician work only their own task, and shows its site only while it is open", async () => {
    const mine = await newTask(people.field.id);
    const theirs = await newTask(people.owner.id);
    expect(await move("field", theirs, "done")).toContain("not found");

    const sites = must(await people.field.client.rpc("my_task_sites"));
    expect(sites.map((site) => site.task_id)).toEqual([mine]);
    expect(sites[0]).toMatchObject({ customer_name: "Test Customer", site_city: "Anand" });

    expect(await move("field", mine, "cancelled")).toContain("Ask the office");
    expect(await move("field", mine, "blocked")).toContain("blocking");
    expect(await move("field", mine, "blocked", "Gate locked")).toBeUndefined();
    expect(await move("field", mine, "done", "Photos taken")).toBeUndefined();
    expect(await move("field", mine, "in_progress")).toContain("Ask the office");
    expect(must(await people.field.client.rpc("my_task_sites"))).toEqual([]);

    const row = must(await people.owner.client.from("tasks").select("*").eq("id", mine).single());
    expect(row).toMatchObject({
      status: "done",
      is_field_task: true,
      progress_note: "Gate locked",
      completion_note: "Photos taken",
      completed_by: people.field.id,
    });
  });

  it("counts a completed task as progress and lets the office reopen it", async () => {
    const applicationId = await newApplication();
    const old = "2020-01-01T00:00:00+00:00";
    must(await admin.from("applications").update({ last_progress_at: old }).eq("id", applicationId).select("id"));
    const id = await newTask(people.office_admin.id, applicationId);
    expect(await move("office_admin", id, "in_progress")).toBeUndefined();
    const progress = async () =>
      must(await admin.from("applications").select("last_progress_at").eq("id", applicationId).single()).last_progress_at;
    expect(await progress()).toBe(old);
    expect(await move("office_admin", id, "done")).toBeUndefined();
    expect(await progress()).not.toBe(old);
    expect(await move("coordinator", id, "open")).toContain("opened again");
    expect(await move("coordinator", id, "open", "Customer called back")).toBeUndefined();
    const row = must(await admin.from("tasks").select("status, completed_at").eq("id", id).single());
    expect(row).toEqual({ status: "open", completed_at: null });
  });
});

describe("database updates", () => {
  it("covers every update file and finds none missing here", async () => {
    const files = readdirSync("supabase").filter((name) => /^update-\d+\.sql$/.test(name)).sort();
    expect(await findMissingUpdates(admin)).toEqual([]);
    const absent = { error: { code: "PGRST205" } };
    const empty = { from: () => ({ select: () => ({ limit: async () => absent }) }), rpc: async () => absent };
    expect(await findMissingUpdates(empty as unknown as Client)).toEqual(files);
  });
});
