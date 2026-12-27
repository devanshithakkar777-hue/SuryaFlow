/** The database's review rules, with real sessions against the local Supabase stack. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomBytes, randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database, Json } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("Document review tests only run against a local Supabase.");
}
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin: Client = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY ?? "", options);

function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  if (result.data == null) throw new Error("Expected data");
  return result.data;
}

async function createMember(orgId: string, role: "owner" | "field") {
  const email = `${role}-${randomUUID()}@test.local`;
  const password = "local-test-password";
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  await admin.from("profiles").insert({ id: data.user.id, org_id: orgId, full_name: `Test ${role}`, email, role }).throwOnError();
  const client: Client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
  await client.auth.signInWithPassword({ email, password });
  return { id: data.user.id, client };
}

async function createInstaller() {
  const org = must(await admin.from("organisations").insert({ name: `Review ${randomUUID()}` }).select("id").single());
  const [owner, field] = await Promise.all([createMember(org.id, "owner"), createMember(org.id, "field")]);
  const stage = must(await admin.from("scheme_stages").select("id, scheme_version_id").eq("code", "onboarded").single());
  const customer = must(
    await admin.from("customers").insert({ org_id: org.id, full_name: "Test Customer", phone: "9876543210" }).select("id").single(),
  );
  const application = must(
    await admin
      .from("applications")
      .insert({
        org_id: org.id, customer_id: customer.id, scheme_version_id: stage.scheme_version_id, current_stage_id: stage.id,
        utility_code: "MGVCL", consumer_number: "12345678901", site_address: "1 Test Road", site_city: "Anand",
        site_pincode: "388001", capacity_kwp: 3, owner_id: owner.id, last_progress_at: "2026-01-01T00:00:00Z",
      })
      .select("id")
      .single(),
  );
  return { orgId: org.id, applicationId: application.id, owner, field };
}
type Installer = Awaited<ReturnType<typeof createInstaller>>;
let a: Installer;
let b: Installer;

async function register(client: Client, installer: Installer, documentType: string, taskId?: string) {
  const id = randomUUID();
  const { error } = await client.rpc("register_document", {
    p_id: id,
    p_application_id: installer.applicationId,
    p_document_type: documentType,
    p_storage_path: `${installer.orgId}/${installer.applicationId}/${id}.pdf`,
    p_original_name: "file.pdf",
    p_mime_type: "application/pdf",
    p_size_bytes: 10,
    p_sha256: randomBytes(32).toString("hex"),
    p_task_id: taskId,
    // The application is shared, so an earlier test may have verified the current copy.
    p_replace_reason: "Replaced in a test",
  });
  return { id, error };
}

const start = (installer: Installer, documentId: string) =>
  admin.rpc("start_extraction", {
    p_org_id: installer.orgId, p_document_id: documentId, p_requested_by: installer.owner.id,
    p_provider: "test", p_model: "test", p_prompt_version: "test", p_contract_version: "test",
  });

async function readWithOneField(installer: Installer, documentId: string) {
  const runId = must(await start(installer, documentId));
  const { error } = await admin.rpc("complete_extraction", {
    p_run_id: runId,
    p_result: {
      detected_type: "bank_proof", type_confidence: "high", raw_output: {}, duration_ms: 5,
      fields: [{ field_key: "ifsc", ai_value: "EXMP0000417", confidence: "high", evidence: "IFSC EXMP0000417", page: 1 }],
    },
  });
  if (error) throw new Error(error.message);
  return must(await admin.from("extracted_fields").select("id").eq("run_id", runId).single()).id;
}

const sync = (installer: Installer, findings: Json) =>
  admin.rpc("sync_rule_findings", { p_org_id: installer.orgId, p_application_id: installer.applicationId, p_findings: findings });
const blocker = (documentId: string, signature: string) => ({
  document_id: documentId, related_document_id: null, run_id: null, code: "name_mismatch", severity: "blocker",
  message: "Different names", details: { signature },
});

beforeAll(async () => {
  [a, b] = await Promise.all([createInstaller(), createInstaller()]);
}, 60_000);

describe("upload", () => {
  it("replaces the current document of a type the AI reads", async () => {
    const first = await register(a.owner.client, a, "electricity_bill");
    const second = await register(a.owner.client, a, "electricity_bill");
    const rows = must(await admin.from("documents").select("id, status, supersedes_id").in("id", [first.id, second.id]));
    expect(rows.find((row) => row.id === first.id)?.status).toBe("superseded");
    expect(rows.find((row) => row.id === second.id)).toMatchObject({ status: "pending_review", supersedes_id: first.id });
  });

  it("limits a technician to field documents on their own task", async () => {
    const task = (assignee: string) =>
      admin
        .from("tasks")
        .insert({ org_id: a.orgId, application_id: a.applicationId, title: "Photos", assignee_id: assignee })
        .select("id")
        .single();
    const [own, other] = [must(await task(a.field.id)), must(await task(a.owner.id))];
    expect((await register(a.field.client, a, "site_photo_before", own.id)).error).toBeNull();
    expect((await register(a.field.client, a, "site_photo_before", other.id)).error?.code).toBe("42501");
    expect((await register(a.field.client, a, "site_photo_before")).error?.code).toBe("42501");
    expect((await register(a.field.client, a, "bank_proof", own.id)).error?.code).toBe("42501");
  });

  it("refuses another installer's application", async () => {
    expect((await register(a.owner.client, b, "bank_proof")).error?.code).toBe("P0002");
  });
});

describe("review", () => {
  it("verifies only after every value is reviewed and every serious problem is dismissed", async () => {
    const { client, id: reviewer } = a.owner;
    const document = await register(client, a, "bank_proof");
    const verify = () => client.rpc("review_document", { p_document_id: document.id, p_decision: "verified" });
    expect((await verify()).error?.hint).toBe("fields");

    const fieldId = await readWithOneField(a, document.id);
    expect((await verify()).error?.hint).toBe("fields");
    must(await client.rpc("review_field", { p_field_id: fieldId, p_decision: "corrected", p_final_value: "EXMP0000418" }));

    expect((await sync(a, [blocker(document.id, "one")])).error).toBeNull();
    expect((await verify()).error?.hint).toBe("blocker");
    const finding = must(await client.from("findings").select("id").eq("document_id", document.id).single());
    expect((await client.rpc("review_finding", { p_finding_id: finding.id, p_decision: "confirmed" })).error).toBeNull();
    expect((await verify()).error?.hint).toBe("blocker");
    expect((await client.rpc("review_finding", { p_finding_id: finding.id, p_decision: "dismissed" })).error?.code).toBe("22023");
    expect(
      (await client.rpc("review_finding", { p_finding_id: finding.id, p_decision: "dismissed", p_note: "Married name" })).error,
    ).toBeNull();
    expect((await verify()).error).toBeNull();

    const application = must(await admin.from("applications").select("last_progress_at").eq("id", a.applicationId).single());
    expect(new Date(application.last_progress_at).getFullYear()).toBeGreaterThan(2025);
    const history = must(await client.from("audit_log").select("actor_id, entity").eq("entity_id", fieldId).eq("action", "update"));
    expect(history).toEqual([{ actor_id: reviewer, entity: "extracted_fields" }]);
    // A verified document's values can no longer be changed.
    expect((await client.rpc("review_field", { p_field_id: fieldId, p_decision: "accepted" })).error?.code).toBe("P0002");
  });

  it("keeps a decision when a check is repeated and drops a problem that no longer holds", async () => {
    const document = await register(b.owner.client, b, "bank_proof");
    await sync(b, [blocker(document.id, "same"), blocker(document.id, "gone")]);
    const rows = () => admin.from("findings").select("id, status, details").eq("document_id", document.id);
    const kept = must(await rows()).find((row) => (row.details as { signature: string }).signature === "same")!;
    await b.owner.client.rpc("review_finding", { p_finding_id: kept.id, p_decision: "confirmed" });
    await sync(b, [blocker(document.id, "same")]);
    expect(must(await rows())).toEqual([expect.objectContaining({ id: kept.id, status: "confirmed" })]);
  });

  it("keeps technicians and other installers out", async () => {
    const document = await register(b.owner.client, b, "identity_proof");
    const fieldId = await readWithOneField(b, document.id);
    const accept = { p_field_id: fieldId, p_decision: "accepted" as const };
    expect((await b.field.client.rpc("review_field", accept)).error?.code).toBe("42501");
    expect((await a.owner.client.rpc("review_field", accept)).error?.code).toBe("P0002");
    // Only the server may save model results or findings.
    expect((await b.owner.client.rpc("sync_rule_findings", { p_org_id: b.orgId, p_application_id: b.applicationId, p_findings: [] })).error?.code).toBe("42501");
  });
});

describe("extraction runs", () => {
  it("allows one active run per document and recovers from an abandoned one", async () => {
    const document = await register(b.owner.client, b, "electricity_bill");
    const first = must(await start(b, document.id));
    expect((await start(b, document.id)).error?.code).toBe("23505");
    await admin.from("extraction_runs").update({ started_at: "2026-01-01T00:00:00Z" }).eq("id", first).throwOnError();
    expect((await start(b, document.id)).error).toBeNull();
    const abandoned = must(await admin.from("extraction_runs").select("status, error_code").eq("id", first).single());
    expect(abandoned).toEqual({ status: "failed", error_code: "internal" });
  });
});

describe("document list", () => {
  const row = async (client: Client, id: string) =>
    (await client.from("document_list").select("*").eq("id", id).maybeSingle().throwOnError()).data;

  it("keeps processing and review apart from upload to verification", async () => {
    const { client } = a.owner;
    const document = await register(client, a, "bank_proof");
    expect(await row(client, document.id)).toMatchObject({ processing: "uploaded", review: "pending_review", attention: 0, owner_name: "Test owner" });

    const run = must(await start(a, document.id));
    expect(await row(client, document.id)).toMatchObject({ processing: "processing", attention: 0 });
    await admin.from("extraction_runs").update({ started_at: "2026-01-01T00:00:00Z" }).eq("id", run).throwOnError();
    expect(await row(client, document.id)).toMatchObject({ processing: "failed", attention: 1 });

    const fieldId = await readWithOneField(a, document.id);
    expect(await row(client, document.id)).toMatchObject({ processing: "extracted", unreviewed_values: 1, attention: 0 });
    await sync(a, [blocker(document.id, "list")]);
    expect(await row(client, document.id)).toMatchObject({ serious: 1, attention: 2, reviewer_name: null });

    await sync(a, []);
    must(await client.rpc("review_field", { p_field_id: fieldId, p_decision: "accepted" }));
    expect((await client.rpc("review_document", { p_document_id: document.id, p_decision: "verified" })).error).toBeNull();
    expect(await row(client, document.id)).toMatchObject({ processing: "extracted", review: "verified", unreviewed_values: 0, reviewer_name: "Test owner" });
    // A verified document that stops matching the application needs attention again.
    await sync(a, [blocker(document.id, "later")]);
    expect(await row(client, document.id)).toMatchObject({ review: "verified", attention: 2 });
    await sync(a, []);
  });

  it("shows nothing to another installer or a technician", async () => {
    const document = await register(a.owner.client, a, "identity_proof");
    expect(await row(b.owner.client, document.id)).toBeNull();
    expect(await row(a.field.client, document.id)).toBeNull();
    expect((await createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options).from("document_list").select("id")).error).not.toBeNull();
  });
});

describe("typing values by hand", () => {
  const typeByHand = (client: Client, documentId: string) =>
    client.rpc("start_manual_entry", { p_document_id: documentId, p_contract_version: "test", p_field_keys: ["ifsc"] });

  it("closes an abandoned reading, so the document can still be verified", async () => {
    const { client } = b.owner;
    const document = await register(client, b, "bank_proof");
    const run = must(await start(b, document.id));
    // A reading that is still going keeps its turn.
    expect((await typeByHand(client, document.id)).error?.hint).toBe("running");
    await admin.from("extraction_runs").update({ started_at: "2026-01-01T00:00:00Z" }).eq("id", run).throwOnError();
    expect((await typeByHand(client, document.id)).error).toBeNull();
    const field = must(await client.from("extracted_fields").select("id").eq("document_id", document.id).single());
    must(await client.rpc("review_field", { p_field_id: field.id, p_decision: "corrected", p_final_value: "EXMP0000417" }));
    expect((await client.rpc("review_document", { p_document_id: document.id, p_decision: "verified" })).error).toBeNull();
  });
});

describe("AI history", () => {
  const run = (installer: Installer, extra: object = {}) => ({
    org_id: installer.orgId, feature: "customer_draft", application_id: installer.applicationId, requested_by: installer.owner.id,
    provider: "test", model: "test", prompt_version: "1", status: "succeeded" as const, duration_ms: 5, ...extra,
  });
  const record = async (installer: Installer, extra?: object) =>
    must(await admin.from("ai_runs").insert(run(installer, extra)).select("id").single()).id;
  const seen = async (client: Client, id: string) =>
    (await client.from("ai_history").select("*").eq("id", id).maybeSingle().throwOnError()).data;

  it("shows document readings with their corrections beside other AI use", async () => {
    const document = await register(a.owner.client, a, "bank_proof");
    const fieldId = await readWithOneField(a, document.id);
    must(await a.owner.client.rpc("review_field", { p_field_id: fieldId, p_decision: "corrected", p_final_value: "Changed" }));
    const { data } = await a.owner.client.from("ai_history").select("*").eq("document_id", document.id).single().throwOnError();
    expect(data).toMatchObject({ feature: "document_reading", status: "succeeded", values_reviewed: 1, values_changed: 1 });
    expect(await seen(a.owner.client, await record(a))).toMatchObject({ feature: "customer_draft", outcome: null, requester_name: "Test owner" });
  });

  it("is hidden from technicians and other installers, and nobody can write their own", async () => {
    const id = await record(a);
    expect(await seen(a.field.client, id)).toBeNull();
    expect(await seen(b.owner.client, id)).toBeNull();
    expect((await a.owner.client.from("ai_runs").insert(run(a))).error?.code).toBe("42501");
    expect((await admin.from("ai_runs").insert(run(a, { application_id: b.applicationId }))).error?.code).toBe("23503");
  });

  it("keeps the first decision of an office member of the same installer", async () => {
    const id = await record(a);
    const decide = async (client: Client, p_outcome: "used" | "discarded", p_run_id = id) =>
      (await client.rpc("record_ai_outcome", { p_run_id, p_outcome })).error?.code;
    expect(await decide(a.field.client, "used")).toBe("42501");
    expect(await decide(b.owner.client, "used")).toBe("P0002");
    expect(await decide(a.owner.client, "used")).toBeUndefined();
    expect(await decide(a.owner.client, "discarded")).toBe("P0002");
    const failed = await record(a, { status: "failed", error_code: "timeout" });
    expect(await decide(a.owner.client, "used", failed)).toBe("P0002");
  });
});

describe("benchmark trials", () => {
  it("saves a trial once per position", async () => {
    const trial = {
      dataset_version: "test", case_code: "A1", method: "manual", participant: "Test", familiarity: "New",
      sequence_no: 1, started_at: "2026-12-26T00:00:00Z", human_ms: 1000, ai_ms: 0, cost_usd: null,
      model: null, prompt_version: null, submitted: {},
    };
    const save = (client: Client) => client.rpc("record_benchmark_trial", { p_trial: trial });
    expect((await save(b.owner.client)).error).toBeNull();
    expect((await save(b.owner.client)).error?.code).toBe("23505");
    expect((await save(b.field.client)).error?.code).toBe("42501");
  });
});
