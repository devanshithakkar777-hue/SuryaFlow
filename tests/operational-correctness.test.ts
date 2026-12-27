/**
 * Phase 1 rules, with real sessions against the local Supabase stack: recorded problems reach the
 * office, and mistakes can be put right without losing history.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomBytes, randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database, Json } from "@/lib/supabase/database.types";
import type { StaffRole } from "@/modules/identity/roles";

type Client = SupabaseClient<Database>;
type Status = Database["public"]["Enums"]["application_status"];
type TaskStatus = Database["public"]["Enums"]["task_status"];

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

const people = {} as Record<StaffRole | "outsider", { id: string; client: Client }>;
const stageId = new Map<string, string>();
let orgId: string;

async function addPerson(key: StaffRole | "outsider", org: string, role: StaffRole) {
  const email = `ops-${key}-${run}@test.local`;
  const password = "local-test-password";
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;
  await admin.from("profiles").insert({ id, org_id: org, full_name: `Ops ${key}`, email, role }).throwOnError();
  const client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
  const session = await client.auth.signInWithPassword({ email, password });
  if (session.error) throw session.error;
  people[key] = { id, client };
}

let connection = Number(`2${Date.now().toString().slice(-9)}0`);
async function newApplication() {
  const { client } = people.owner;
  const customer = must(await client.rpc("save_customer", { p_full_name: "Ops Customer", p_phone: "9876543210" }));
  const consumerNumber = String(connection++);
  const details = {
    p_utility_code: "MGVCL",
    p_consumer_number: consumerNumber,
    p_site_address: "1 Test Road",
    p_site_city: "Anand",
    p_site_pincode: "388001",
    p_capacity_kwp: 3,
    p_financing: "self" as const,
    p_owner_id: people.coordinator.id,
  };
  const id = must(await client.rpc("create_application", { p_customer_id: customer, p_scheme_code: "PMSG", ...details }));
  return { id, customer, details };
}

const register = async (who: StaffRole, applicationId: string, type: string) => {
  const id = randomUUID();
  const { error } = await people[who].client.rpc("register_document", {
    p_id: id,
    p_application_id: applicationId,
    p_document_type: type,
    p_storage_path: `${orgId}/${applicationId}/${id}.pdf`,
    p_original_name: `${type}.pdf`,
    p_mime_type: "application/pdf",
    p_size_bytes: 10,
    p_sha256: randomBytes(32).toString("hex"),
  });
  return { id, error: error?.message };
};

/** Uploads and verifies through the same functions the app uses. */
async function verifiedDocument(applicationId: string, type: string) {
  const { id } = await register("coordinator", applicationId, type);
  if (["electricity_bill", "identity_proof", "bank_proof"].includes(type)) {
    const args = { p_document_id: id, p_contract_version: "test", p_field_keys: [] };
    expect((await people.coordinator.client.rpc("start_manual_entry", args)).error).toBeNull();
  }
  expect((await review("coordinator", id, "verified")).error).toBeNull();
  return id;
}
const review = (who: StaffRole, id: string, decision: "verified" | "rejected", reason?: string) =>
  people[who].client.rpc("review_document", { p_document_id: id, p_decision: decision, p_reason: reason });

const compare = async (applicationId: string, findings: Json = [], org = orgId) =>
  expect(
    (await admin.rpc("sync_rule_findings", { p_org_id: org, p_application_id: applicationId, p_findings: findings })).error,
  ).toBeNull();
const mismatch = (documentId: string) => [
  {
    document_id: documentId,
    related_document_id: null,
    run_id: null,
    code: "consumer_number_mismatch",
    severity: "blocker",
    message: "The bill shows another consumer number.",
    details: { signature: "one" },
  },
];

const advance = async (applicationId: string) =>
  (
    await people.coordinator.client.rpc("record_stage", {
      p_application_id: applicationId,
      p_expected_stage_id: stageId.get("onboarded")!,
      p_to_stage_id: stageId.get("documents_ready")!,
      p_kind: "advance",
      p_occurred_on: today,
      p_source: "internal",
    })
  ).error?.message;

const setStatus = async (who: StaffRole | "outsider", id: string, status: Status, evidence?: string) => {
  const { data, error } = await people[who].client.rpc("set_application_status", {
    p_id: id,
    p_status: status,
    p_reason: "Recorded in a test",
    p_evidence_document_id: evidence,
  });
  return error ? error.message : data;
};

async function newTask(applicationId: string, title: string) {
  return must(
    await people.coordinator.client.rpc("save_task", {
      p_application_id: applicationId,
      p_title: title,
      p_assignee_id: people.field.id,
    }),
  );
}
const move = async (who: StaffRole, id: string, status: TaskStatus, note = "") =>
  (await people[who].client.rpc("set_task_status", { p_id: id, p_status: status, p_note: note })).error?.message;

const reasons = async (applicationId: string, client = people.office_admin.client) =>
  must(
    await client.from("application_attention").select("kind, detail").eq("application_id", applicationId).order("kind"),
  );
const activity = async (applicationId: string, kinds: string[]) =>
  must(
    await people.office_admin.client
      .from("application_activity")
      .select("kind, detail, actor_id")
      .eq("application_id", applicationId)
      .in("kind", kinds)
      .order("at"),
  );

beforeAll(async () => {
  const orgs = must(await admin.from("organisations").insert([{ name: `Ops ${run}` }, { name: `Ops other ${run}` }]).select("id"));
  orgId = orgs[0].id;
  await Promise.all([
    ...(["owner", "office_admin", "coordinator", "field"] as const).map((role) => addPerson(role, orgId, role)),
    addPerson("outsider", orgs[1].id, "owner"),
  ]);
  for (const stage of must(await admin.from("scheme_stages").select("id, code"))) stageId.set(stage.code, stage.id);
}, 60_000);

describe("1. blocked tasks", () => {
  it("reach the office at once with the technician's note, and clear when work resumes", async () => {
    const { id } = await newApplication();
    const task = await newTask(id, "Take roof photos");
    expect(await move("field", task, "blocked", "Roof is locked")).toBeUndefined();
    expect(await reasons(id)).toContainEqual({ kind: "blocked_task", detail: "Take roof photos: Roof is locked" });
    const queue = must(
      await people.office_admin.client.from("attention_queue").select("priority").eq("application_id", id).single(),
    );
    expect(queue.priority).toBe(3);
    expect(await reasons(id, people.outsider.client)).toEqual([]);

    expect(await move("field", task, "blocked", "Still locked, owner is away")).toBeUndefined();
    expect(await move("field", task, "in_progress", "Got the key")).toBeUndefined();
    expect((await reasons(id)).map((reason) => reason.kind)).not.toContain("blocked_task");
    // Sending the same update twice adds nothing to the history.
    expect(await move("field", task, "in_progress", "Got the key")).toBeUndefined();
    // Every note stays, not only the latest.
    expect(await activity(id, ["task_blocked", "task_noted", "task_started"])).toEqual([
      { kind: "task_blocked", detail: "Take roof photos: Roof is locked", actor_id: people.field.id },
      { kind: "task_noted", detail: "Take roof photos: Still locked, owner is away", actor_id: people.field.id },
      { kind: "task_started", detail: "Take roof photos: Got the key", actor_id: people.field.id },
    ]);
  });
});

describe("2. verified documents that no longer match", () => {
  async function readyCase() {
    const application = await newApplication();
    const bill = await verifiedDocument(application.id, "electricity_bill");
    await verifiedDocument(application.id, "identity_proof");
    await verifiedDocument(application.id, "bank_proof");
    return { ...application, bill };
  }

  it("stop the case and flag it until the problem is dismissed or gone", async () => {
    const { id, bill } = await readyCase();
    await compare(id, mismatch(bill));
    expect(await advance(id)).toContain("serious problem that is not resolved: Electricity bill");
    expect(await reasons(id)).toContainEqual({
      kind: "document_conflict",
      detail: "Electricity bill: The bill shows another consumer number.",
    });

    const finding = must(await admin.from("findings").select("id").eq("document_id", bill).single()).id;
    const decide = (decision: "confirmed" | "dismissed") =>
      people.coordinator.client.rpc("review_finding", { p_finding_id: finding, p_decision: decision, p_note: "Old meter number" });
    expect((await decide("confirmed")).error).toBeNull();
    expect(await advance(id)).toContain("Electricity bill");
    expect((await decide("dismissed")).error).toBeNull();
    expect(await reasons(id)).toEqual([]);
    expect(await advance(id)).toBeUndefined();
  });

  it("wait for a new comparison after the consumer number changes", async () => {
    const { id, details } = await readyCase();
    const edit = (changes: object) =>
      people.coordinator.client.rpc("update_application", { p_id: id, ...details, ...changes });
    // A detail that no document is compared with does not matter.
    expect((await edit({ p_capacity_kwp: 5 })).error).toBeNull();
    const mark = async () =>
      must(await admin.from("applications").select("documents_recheck_since").eq("id", id).single()).documents_recheck_since;
    expect(await mark()).toBeNull();

    expect((await edit({ p_capacity_kwp: 5, p_consumer_number: String(connection++) })).error).toBeNull();
    expect(await advance(id)).toContain("have not been compared");
    await compare(id);
    expect(await advance(id)).toBeUndefined();
    // The mark is bookkeeping, so the history names only what the person changed.
    const names = (await activity(id, ["details_updated"])).map((entry) => entry.detail);
    expect(names).toEqual(["capacity kwp", "consumer number"]);
  });

  it("wait for a new comparison after the customer is renamed", async () => {
    const { id, customer } = await readyCase();
    const rename = { p_id: customer, p_full_name: "Someone Else", p_phone: "9876543210" };
    expect((await people.coordinator.client.rpc("save_customer", rename)).error).toBeNull();
    expect(await advance(id)).toContain("have not been compared");
    await compare(id);
    expect(await advance(id)).toBeUndefined();
  });

  it("also stop a case from being completed", async () => {
    const { id, bill } = await readyCase();
    const last = must(await admin.from("applications").update({ current_stage_id: stageId.get("handed_over") }).eq("id", id).select("id"));
    expect(last).toHaveLength(1);
    await compare(id, mismatch(bill));
    expect(await setStatus("coordinator", id, "completed")).toContain("Electricity bill");
    await compare(id);
    expect(await setStatus("coordinator", id, "completed")).toBe(0);
  });
});

describe("3. reopening a verification", () => {
  const reopen = async (who: StaffRole | "outsider", id: string, reason = "Agreement of another customer") =>
    (await people[who].client.rpc("reopen_document_review", { p_document_id: id, p_reason: reason })).error?.message;

  it("needs an owner or coordinator and a reason, and keeps the first decision", async () => {
    const { id } = await newApplication();
    const document = await verifiedDocument(id, "vendor_agreement");
    expect(await reopen("office_admin", document)).toContain("Only an owner");
    expect(await reopen("field", document)).toContain("Office access");
    expect(await reopen("outsider", document)).toContain("not found");
    expect(await reopen("owner", document, "  ")).toContain("reason");
    expect(await reopen("owner", document)).toBeUndefined();
    expect(await reopen("owner", document)).toContain("Only a verified document");

    const row = must(await admin.from("documents").select("status, reviewed_by, reopen_reason").eq("id", document).single());
    expect(row).toEqual({ status: "pending_review", reviewed_by: null, reopen_reason: "Agreement of another customer" });
    expect(await activity(id, ["document_verified", "document_reopened"])).toEqual([
      { kind: "document_verified", detail: "Consumer-vendor agreement", actor_id: people.coordinator.id },
      {
        kind: "document_reopened",
        detail: "Consumer-vendor agreement: Agreement of another customer",
        actor_id: people.owner.id,
      },
    ]);
    // The wrong copy can now be rejected, which was impossible before.
    expect((await review("office_admin", document, "rejected", "Send the signed agreement")).error).toBeNull();
  });

  it("takes the document out of the stage check", async () => {
    const { id } = await newApplication();
    const bill = await verifiedDocument(id, "electricity_bill");
    await verifiedDocument(id, "identity_proof");
    await verifiedDocument(id, "bank_proof");
    expect(await reopen("coordinator", bill)).toBeUndefined();
    expect(await advance(id)).toContain("must be verified first: Electricity bill");
    expect((await reasons(id)).map((reason) => reason.kind)).toEqual(["unverified_document"]);
  });
});

describe("4. closure by the authority", () => {
  it("needs an owner or coordinator, and proof of the right kind from the same application", async () => {
    const { id } = await newApplication();
    const letter = (await register("office_admin", id, "discom_letter")).id;
    const photo = (await register("office_admin", id, "site_photo_before")).id;
    const elsewhere = (await register("office_admin", (await newApplication()).id, "discom_letter")).id;
    expect(await setStatus("office_admin", id, "closed_by_authority", letter)).toContain("Only an owner");
    expect(await setStatus("coordinator", id, "closed_by_authority")).toContain("needs evidence");
    expect(await setStatus("coordinator", id, "closed_by_authority", photo)).toContain("not a current");
    expect(await setStatus("coordinator", id, "closed_by_authority", elsewhere)).toContain("not a current");
    expect(await setStatus("outsider", id, "closed_by_authority", letter)).toContain("not found");
    expect(await setStatus("coordinator", id, "withdrawn", letter)).toContain("only recorded for");
    expect(await setStatus("coordinator", id, "closed_by_authority", letter)).toBe(1); // the automatic one

    const evidence = async () =>
      must(await admin.from("applications").select("status_evidence_id").eq("id", id).single()).status_evidence_id;
    expect(await evidence()).toBe(letter);
    const logged = must(await people.office_admin.client.from("audit_log").select("after").eq("entity_id", id).eq("action", "update"));
    expect(logged.at(-1)?.after).toMatchObject({ status: "closed_by_authority", status_evidence_id: letter });

    // Undoing an official closure needs the same people as recording it.
    expect(await setStatus("office_admin", id, "open")).toContain("Only an owner");
    expect(await setStatus("owner", id, "open")).toBe(0);
    expect(await evidence()).toBeNull();
  });

  it("refuses evidence that was rejected", async () => {
    const { id } = await newApplication();
    const letter = (await register("coordinator", id, "discom_letter")).id;
    expect((await review("coordinator", letter, "rejected", "Unreadable")).error).toBeNull();
    expect(await setStatus("coordinator", id, "closed_by_authority", letter)).toContain("not a current");
  });
});

describe("5. closing an application", () => {
  it("cancels unfinished tasks with a history entry each, and leaves finished ones alone", async () => {
    const { id } = await newApplication();
    const [open, blocked, done] = [await newTask(id, "Call customer"), await newTask(id, "Visit site"), await newTask(id, "Take photos")];
    await move("field", blocked, "blocked", "Gate locked");
    await move("field", done, "done", "Sent");
    expect(await setStatus("office_admin", id, "on_hold")).toBe(0);
    expect(await setStatus("office_admin", id, "withdrawn")).toBe(3); // with the automatic one

    const rows = must(await admin.from("tasks").select("id, status, progress_note").eq("application_id", id));
    const note = "Cancelled automatically because the application was withdrawn.";
    expect(rows.find((row) => row.id === open)).toMatchObject({ status: "cancelled", progress_note: note });
    expect(rows.find((row) => row.id === blocked)).toMatchObject({ status: "cancelled", progress_note: note });
    expect(rows.find((row) => row.id === done)?.status).toBe("done");
    const cancelled = await activity(id, ["task_cancelled"]);
    expect(cancelled).toHaveLength(3);
    expect(cancelled.every((entry) => entry.actor_id === people.office_admin.id && entry.detail?.endsWith(note))).toBe(true);
    // The technician no longer sees the customer's details.
    const sites = must(await people.field.client.rpc("my_task_sites")).map((site) => site.task_id);
    expect(sites).not.toContain(open);
    expect(sites).not.toContain(blocked);
  });

  it("refuses new work until it is reopened, and reopening does not bring tasks back", async () => {
    const { id } = await newApplication();
    const task = await newTask(id, "Call customer");
    expect(await setStatus("coordinator", id, "withdrawn")).toBe(2);
    expect(await move("coordinator", task, "open")).toContain("application is closed");
    expect(await move("field", task, "done")).toContain("Ask the office");
    expect((await register("owner", id, "other")).error).toContain("application is closed");
    const add = () => people.owner.client.rpc("save_task", { p_application_id: id, p_title: "New task" });
    expect((await add()).error?.message).toContain("live application");

    expect(await setStatus("coordinator", id, "open")).toBe(0);
    expect(must(await admin.from("tasks").select("status").eq("id", task).single()).status).toBe("cancelled");
    expect(await move("coordinator", task, "open", "Customer came back")).toBeUndefined();
    expect((await add()).error).toBeNull();
  });

  it("accepts only the exact storage path of the new document", async () => {
    const { id } = await newApplication();
    const { id: other } = await newApplication();
    const document = randomUUID();
    const save = (path: string) =>
      people.owner.client.rpc("register_document", {
        p_id: document,
        p_application_id: id,
        p_document_type: "other",
        p_storage_path: path,
        p_original_name: "file.pdf",
        p_mime_type: "application/pdf",
        p_size_bytes: 10,
        p_sha256: randomBytes(32).toString("hex"),
      });
    for (const path of [`${orgId}/${id}/../../${orgId}/${other}/${document}.pdf`, `${orgId}/${id}/${randomUUID()}.pdf`]) {
      expect((await save(path)).error?.message).toContain("Unexpected storage path");
    }
    expect((await save(`${orgId}/${id}/${document}.pdf`)).error).toBeNull();
  });

  it("closes once when two people close it together", async () => {
    const { id } = await newApplication();
    await newTask(id, "Call customer");
    const results = await Promise.all([setStatus("owner", id, "withdrawn"), setStatus("coordinator", id, "withdrawn")]);
    expect(results).toContain(2);
    expect(results.filter((result) => typeof result === "string" && result.includes("already has that status"))).toHaveLength(1);
    expect(await activity(id, ["status_changed"])).toHaveLength(1);
    expect(await activity(id, ["task_cancelled"])).toHaveLength(2);
  });

  it("leaves no unfinished task when a task is added while the application closes", async () => {
    const { id } = await newApplication();
    await Promise.all([
      setStatus("coordinator", id, "withdrawn"),
      ...Array.from({ length: 6 }, (_, index) =>
        people.owner.client.rpc("save_task", { p_application_id: id, p_title: `Late task ${index}` }),
      ),
    ]);
    const left = must(await admin.from("tasks").select("id").eq("application_id", id).eq("status", "open"));
    expect(left).toEqual([]);
  });
});

describe("application workspace", () => {
  const row = async (id: string, who: StaffRole | "outsider" = "office_admin") =>
    (await people[who].client.from("application_worklist").select("*").eq("id", id).throwOnError()).data?.[0];

  it("lists document readiness by the same rule as the stage check", async () => {
    const { id } = await newApplication();
    expect(await row(id)).toMatchObject({ documents_ready: 0, documents_complete: false });
    const documents = await Promise.all(
      ["electricity_bill", "identity_proof", "bank_proof"].map((type) => verifiedDocument(id, type)),
    );
    await compare(id);
    expect(await row(id)).toMatchObject({ documents_ready: 3, documents_needed: 3, documents_complete: true });

    await compare(id, mismatch(documents[0]));
    expect(await row(id)).toMatchObject({ documents_ready: 2, documents_complete: false });
    expect(await advance(id)).toContain("serious problem");
  });

  it("counts open, blocked and overdue tasks, and puts the most urgent reason first", async () => {
    const { id } = await newApplication();
    const task = await newTask(id, "Survey the roof");
    await newTask(id, "Call the customer");
    await move("field", task, "blocked", "Gate locked");
    const listed = await row(id);
    // Two added here and the automatic one.
    expect(listed).toMatchObject({ unfinished_tasks: 3, blocked_tasks: 1, overdue_tasks: 0 });
    expect(listed?.top_reason).toMatchObject({ kind: "blocked_task" });
    const latest = await activity(id, ["task_blocked"]);
    expect(latest).toHaveLength(1);
    expect(Date.parse(listed!.last_activity_at!)).toBeGreaterThan(Date.now() - 60_000);
  });

  it("shows nothing to technicians or other installers", async () => {
    const { id } = await newApplication();
    await setStatus("coordinator", id, "on_hold");
    await people.owner.client.rpc("add_application_note", { p_id: randomUUID(), p_application_id: id, p_body: "Private" });
    for (const who of ["field", "outsider"] as const) {
      expect(await row(id, who)).toBeUndefined();
      const { client } = people[who];
      expect(must(await client.from("application_notes").select("id").eq("application_id", id))).toEqual([]);
      expect(must(await client.from("application_status_history").select("id").eq("application_id", id))).toEqual([]);
      const note = { p_id: randomUUID(), p_application_id: id, p_body: "Not mine" };
      expect((await client.rpc("add_application_note", note)).error).not.toBeNull();
    }
  });

  it("saves a note once, keeps it, and takes notes after closing", async () => {
    const { id } = await newApplication();
    await setStatus("coordinator", id, "withdrawn");
    const note = { p_id: randomUUID(), p_application_id: id, p_body: " Customer will call back " };
    const { client } = people.office_admin;
    const saved = await Promise.all([client.rpc("add_application_note", note), client.rpc("add_application_note", note)]);
    expect(saved.map(({ error }) => error)).toEqual([null, null]);
    const read = async () => must(await client.from("application_notes").select("id, body, created_by").eq("application_id", id));
    expect(await read()).toEqual([
      { id: note.p_id, body: "Customer will call back", created_by: people.office_admin.id },
    ]);
    expect((await admin.from("application_notes").update({ body: "Changed" }).eq("id", note.p_id)).error?.message).toContain(
      "append-only",
    );
    expect((await client.from("application_notes").delete().eq("id", note.p_id)).error).not.toBeNull();
    expect((await client.rpc("add_application_note", { ...note, p_id: randomUUID(), p_body: " " })).error).not.toBeNull();
  });

  it("keeps who changed the status, from what, why and with which evidence", async () => {
    const { id } = await newApplication();
    await setStatus("office_admin", id, "on_hold");
    const letter = (await register("coordinator", id, "discom_letter")).id;
    await setStatus("coordinator", id, "closed_by_authority", letter);
    await setStatus("owner", id, "open");
    const history = must(
      await people.office_admin.client
        .from("application_status_history")
        .select("from_status, to_status, actor_id, reason, evidence_document_id")
        .eq("application_id", id)
        .order("id"),
    );
    // The same reason each time: the log stores it once, and the history still shows it.
    const reason = "Recorded in a test";
    expect(history).toEqual([
      { from_status: "open", to_status: "on_hold", actor_id: people.office_admin.id, reason, evidence_document_id: null },
      { from_status: "on_hold", to_status: "closed_by_authority", actor_id: people.coordinator.id, reason, evidence_document_id: letter },
      { from_status: "closed_by_authority", to_status: "open", actor_id: people.owner.id, reason, evidence_document_id: null },
    ]);
  });

  it("records a stage once when two people record it together", async () => {
    const { id } = await newApplication();
    await Promise.all(["electricity_bill", "identity_proof", "bank_proof"].map((type) => verifiedDocument(id, type)));
    await compare(id);
    const results = await Promise.all([advance(id), advance(id)]);
    expect(results.filter((message) => message === undefined)).toHaveLength(1);
  });
});

describe("replacing a verified document", () => {
  const replace = async (who: StaffRole, applicationId: string, type: string, reason?: string) => {
    const id = randomUUID();
    const { error } = await people[who].client.rpc("register_document", {
      p_id: id,
      p_application_id: applicationId,
      p_document_type: type,
      p_storage_path: `${orgId}/${applicationId}/${id}.pdf`,
      p_original_name: "new.pdf",
      p_mime_type: "application/pdf",
      p_size_bytes: 10,
      p_sha256: randomBytes(32).toString("hex"),
      p_replace_reason: reason,
    });
    return { id, error: error?.message };
  };
  const read = async (id: string) =>
    must(await admin.from("documents").select("status, supersedes_id, replace_reason").eq("id", id).single());

  it("needs an owner or coordinator and a reason, keeps the old copy, and needs a new verification", async () => {
    const { id } = await newApplication();
    const [bill] = await Promise.all(
      ["electricity_bill", "identity_proof", "bank_proof"].map((type) => verifiedDocument(id, type)),
    );
    await compare(id);
    expect((await replace("office_admin", id, "electricity_bill", "Newer bill")).error).toContain("owner or application coordinator");
    expect((await replace("coordinator", id, "electricity_bill")).error).toContain("reason");
    expect((await replace("coordinator", id, "electricity_bill", " x ")).error).toContain("reason");
    expect(await read(bill)).toMatchObject({ status: "verified" });

    const next = await replace("coordinator", id, "electricity_bill", " Newer bill ");
    expect(next.error).toBeUndefined();
    expect(await read(bill)).toMatchObject({ status: "superseded" });
    expect(await read(next.id)).toEqual({ status: "pending_review", supersedes_id: bill, replace_reason: "Newer bill" });
    expect(await advance(id)).toBeDefined();
  });

  it("lets any office member replace a copy that is not verified, and add more files of other types", async () => {
    const { id } = await newApplication();
    const first = await register("office_admin", id, "electricity_bill");
    const second = await replace("office_admin", id, "electricity_bill", "Not needed here");
    expect(await read(second.id)).toMatchObject({ supersedes_id: first.id, replace_reason: null });
    await verifiedDocument(id, "discom_letter");
    expect((await register("office_admin", id, "discom_letter")).error).toBeUndefined();
  });
});

describe("closing and reopening", () => {
  it("only reopens a closed application, and refuses a form opened before someone else's change", async () => {
    const { id } = await newApplication();
    const stale = {
      p_id: id,
      p_status: "on_hold" as const,
      p_reason: "Customer travelling",
      p_expected_status: "open" as const,
    };
    // The automatic "collect the documents" task every new application starts with.
    expect(await setStatus("coordinator", id, "withdrawn")).toBe(1);
    expect((await people.owner.client.rpc("set_application_status", stale)).error?.message).toContain("Someone else changed");
    for (const status of ["on_hold", "completed"] as const) {
      expect(await setStatus("owner", id, status)).toContain("Reopen it before");
    }
    expect(await setStatus("owner", id, "open")).toBe(0);
    expect((await people.owner.client.rpc("set_application_status", stale)).error).toBeNull();
  });

  it("does not reopen a case when its connection already has another live one", async () => {
    const { id, customer, details } = await newApplication();
    await setStatus("coordinator", id, "withdrawn");
    must(
      await people.owner.client.rpc("create_application", { p_customer_id: customer, p_scheme_code: "PMSG", ...details }),
    );
    const { error } = await people.owner.client.rpc("set_application_status", { p_id: id, p_status: "open", p_reason: "Came back" });
    expect(error?.code).toBe("23505");
  });
});

describe("case timeline", () => {
  const timeline = async (id: string, who: StaffRole | "outsider" = "office_admin") =>
    must(
      await people[who].client
        .from("application_activity")
        .select("kind, detail, actor_id")
        .eq("application_id", id)
        .order("at"),
    );

  it("shows internal notes and what staff recorded about customer messages", async () => {
    const { id, customer } = await newApplication();
    const { client } = people.office_admin;
    await client.rpc("add_application_note", { p_id: randomUUID(), p_application_id: id, p_body: "n".repeat(300) }).throwOnError();
    const message = must(
      await client.rpc("save_reviewed_message", {
        p_customer_id: customer,
        p_application_id: id,
        p_category: "progress_update",
        p_language: "en",
        p_template_version: "test",
        p_body: "Hello Ops Customer, we are following up on your enquiry.",
      }),
    );
    await client.rpc("record_message_event", { p_message_id: message, p_kind: "copied" }).throwOnError();
    const sent = { p_message_id: message, p_kind: "recorded_sent", p_channel: "whatsapp", p_sent_on: today } as const;
    await client.rpc("record_message_event", sent).throwOnError();
    const undo = { p_message_id: message, p_kind: "sent_withdrawn", p_note: "Wrong number" } as const;
    await client.rpc("record_message_event", undo).throwOnError();

    const entries = (await timeline(id)).filter(({ kind }) => kind === "note_added" || kind?.startsWith("message_"));
    expect(entries.map(({ kind }) => kind)).toEqual(["note_added", "message_prepared", "message_sent", "message_sent_withdrawn"]);
    expect(entries[0].detail).toHaveLength(200);
    expect(entries[2].detail).toMatch(/^progress update, by WhatsApp, on \d{2} \w{3} \d{4}$/);
    expect(entries[3].detail).toBe("progress update: Wrong number");
    for (const who of ["field", "outsider"] as const) {
      expect((await timeline(id, who)).filter(({ kind }) => kind === "note_added" || kind?.startsWith("message_"))).toEqual([]);
    }
  });

  it("keeps the review of a replaced document and says why it was replaced", async () => {
    const { id } = await newApplication();
    await verifiedDocument(id, "electricity_bill");
    const next = randomUUID();
    await people.owner.client
      .rpc("register_document", {
        p_id: next,
        p_application_id: id,
        p_document_type: "electricity_bill",
        p_storage_path: `${orgId}/${id}/${next}.pdf`,
        p_original_name: "new.pdf",
        p_mime_type: "application/pdf",
        p_size_bytes: 10,
        p_sha256: randomBytes(32).toString("hex"),
        p_replace_reason: "Newer bill",
      })
      .throwOnError();
    expect((await review("coordinator", next, "rejected", "Unreadable")).error).toBeNull();
    await register("coordinator", id, "electricity_bill");
    const documents = (await timeline(id)).filter(({ kind }) => kind?.startsWith("document_"));
    expect(documents.map(({ kind, detail }) => [kind, detail])).toEqual([
      ["document_uploaded", "Electricity bill"],
      ["document_verified", "Electricity bill"],
      ["document_uploaded", "Electricity bill, replacing a verified copy: Newer bill"],
      ["document_rejected", "Electricity bill"],
      ["document_uploaded", "Electricity bill"],
    ]);
  });

  it("keeps the completion of a task that was reopened", async () => {
    const { id } = await newApplication();
    const task = await newTask(id, "Survey the roof");
    expect(await move("field", task, "done", "Measured")).toBeUndefined();
    expect(await move("coordinator", task, "open", "Measure again")).toBeUndefined();
    const entries = (await timeline(id)).filter(({ detail }) => detail?.startsWith("Survey the roof"));
    const kinds = entries.map(({ kind }) => kind);
    expect(kinds).toContain("task_completed");
    expect(kinds.indexOf("task_completed")).toBeLessThan(kinds.indexOf("task_reopened"));
    expect(kinds.filter((kind) => kind === "task_completed")).toHaveLength(1);
  });
});
