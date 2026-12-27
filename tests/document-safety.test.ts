/** AI limits, repeated readings and removing a stored file, with real sessions against the local Supabase stack. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomBytes, randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { describeRefusal } from "@/modules/ai-history/refusal";
import type { Database } from "@/lib/supabase/database.types";
import type { StaffRole } from "@/modules/identity/roles";

type Client = SupabaseClient<Database>;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("These tests only run against a local Supabase.");
}
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin: Client = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY ?? "", options);

function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  if (result.data == null) throw new Error("Expected data");
  return result.data;
}

async function addMember(orgId: string, role: StaffRole) {
  const email = `safety-${randomUUID()}@test.local`;
  const password = "local-test-password";
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  await admin.from("profiles").insert({ id: data.user.id, org_id: orgId, full_name: `Test ${role}`, email, role }).throwOnError();
  const client: Client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
  await client.auth.signInWithPassword({ email, password });
  return { id: data.user.id, client };
}
type Member = Awaited<ReturnType<typeof addMember>>;

const addOrg = async () =>
  must(await admin.from("organisations").insert({ name: `Safety ${randomUUID()}` }).select("id").single()).id;

let org = "";
let owner: Member, officeAdmin: Member, coordinator: Member, field: Member, outsider: Member;
let connection = Number(`7${Date.now().toString().slice(-9)}0`);

async function addApplication() {
  const customer = must(await owner.client.rpc("save_customer", { p_full_name: "Safety Customer", p_phone: "9876543210" }));
  return must(
    await owner.client.rpc("create_application", {
      p_customer_id: customer, p_scheme_code: "PMSG", p_utility_code: "MGVCL", p_consumer_number: String(connection++),
      p_site_address: "1 Test Road", p_site_city: "Anand", p_site_pincode: "388001", p_capacity_kwp: 3,
      p_financing: "self", p_owner_id: owner.id,
    }),
  );
}

async function addDocument(applicationId: string, type: string, sha256 = randomBytes(32).toString("hex")) {
  const id = randomUUID();
  const { error } = await owner.client.rpc("register_document", {
    p_id: id, p_application_id: applicationId, p_document_type: type, p_storage_path: `${org}/${applicationId}/${id}.pdf`,
    p_original_name: "file.pdf", p_mime_type: "application/pdf", p_size_bytes: 10, p_sha256: sha256,
  });
  if (error) throw new Error(error.message);
  return id;
}

const startReading = (documentId: string, member = owner) =>
  admin.rpc("start_extraction", {
    p_org_id: org, p_document_id: documentId, p_requested_by: member.id, p_provider: "test", p_model: "test",
    p_prompt_version: "test", p_contract_version: "test",
  });
const claim = (member: Member, kind: string) => admin.rpc("claim_ai_use", { p_member_id: member.id, p_kind: kind });
const remove = (member: Member, documentId: string, reason = "Uploaded for the wrong customer") =>
  member.client.rpc("remove_document_file", { p_document_id: documentId, p_reason: reason });
const load = async (documentId: string) => must(await admin.from("documents").select("*").eq("id", documentId).single());
const usedToday = async (kind: string, client: Client = owner.client) =>
  must(await client.from("ai_use_today").select("used, per_day").eq("kind", kind))[0];

beforeAll(async () => {
  org = await addOrg();
  [owner, officeAdmin, coordinator, field, outsider] = await Promise.all([
    addMember(org, "owner"), addMember(org, "office_admin"), addMember(org, "coordinator"), addMember(org, "field"),
    addMember(await addOrg(), "owner"),
  ]);
}, 60_000);

describe("limits on AI use", () => {
  it("stops one person after 20 questions in five minutes, and nobody else", async () => {
    for (let count = 0; count < 20; count += 1) expect((await claim(officeAdmin, "question")).data).toBeNull();
    expect((await claim(officeAdmin, "question")).data).toBe("too_fast");
    expect((await claim(coordinator, "question")).data).toBeNull();
    expect((await claim(outsider, "question")).data).toBeNull();
    // A refused question is not counted.
    expect(await usedToday("question")).toMatchObject({ used: 21 });
  });

  it("stops the company at its daily limit, also when requests arrive together", async () => {
    const company = await addOrg();
    const members = await Promise.all(Array.from({ length: 7 }, () => addMember(company, "coordinator")));
    const { per_day } = must(await admin.from("ai_limits").select("per_day").eq("kind", "document_type").single());
    expect(per_day).toBe(200);
    for (const member of members) {
      const count = member === members[6] ? 19 : 30;
      await Promise.all(Array.from({ length: count }, () => claim(member, "document_type")));
    }
    // One use is left and five people ask at once.
    const last = await Promise.all(Array.from({ length: 5 }, () => claim(members[6], "document_type")));
    expect(last.map(({ data }) => data).sort()).toEqual(["daily_limit", "daily_limit", "daily_limit", "daily_limit", null]);
    expect(await usedToday("document_type", members[0].client)).toEqual({ used: 200, per_day: 200 });
    expect((await claim(outsider, "document_type")).data).toBeNull();
  }, 60_000);

  it("shows the count to the office of that company only", async () => {
    expect(must(await field.client.from("ai_use_today").select("kind"))).toEqual([]);
    expect(await usedToday("question", outsider.client)).toMatchObject({ used: 1 });
  });

  it("cannot be used, cleared or raised by a signed-in person", async () => {
    expect((await owner.client.rpc("claim_ai_use", { p_member_id: owner.id, p_kind: "question" })).error?.code).toBe("42501");
    expect((await owner.client.from("ai_uses").delete().eq("org_id", org)).error?.code).toBe("42501");
    expect((await owner.client.from("ai_limits").update({ per_day: 9999 }).eq("kind", "question")).error?.code).toBe("42501");
  });

  it("explains every refusal and how to go on", () => {
    for (const refusal of ["daily_limit", "too_fast", "not_counted"] as const) {
      expect(describeRefusal(refusal, "Type the values by hand.")).toMatch(/\. Type the values by hand\.$/);
    }
  });
});

describe("starting a reading", () => {
  it("refuses a second reading in the seconds after a finished one (D-01)", async () => {
    const document = await addDocument(await addApplication(), "bank_proof");
    const run = must(await startReading(document));
    await admin
      .rpc("complete_extraction", { p_run_id: run, p_result: { detected_type: "bank_proof", type_confidence: "high", raw_output: {}, fields: [] } })
      .throwOnError();
    const before = await usedToday("document_reading");
    expect((await startReading(document)).error?.hint).toBe("just_read");
    expect(await usedToday("document_reading")).toEqual(before);
    expect(must(await admin.from("extraction_runs").select("id").eq("document_id", document))).toHaveLength(1);

    await admin.from("extraction_runs").update({ finished_at: new Date(Date.now() - 11_000).toISOString() }).eq("id", run).throwOnError();
    expect((await startReading(document)).error).toBeNull();
  });

  it("allows another try at once after a failed reading", async () => {
    const document = await addDocument(await addApplication(), "bank_proof");
    const run = must(await startReading(document));
    await admin.from("extraction_runs")
      .update({ status: "failed", error_code: "timeout", finished_at: new Date().toISOString() }).eq("id", run).throwOnError();
    expect((await startReading(document)).error).toBeNull();
  });

  it("counts readings, and leaves no open run behind when the limit is reached", async () => {
    const application = await addApplication();
    // The limit is 30 in five minutes for one person. Every upload replaces the bill before it.
    for (let count = 0; count < 30; count += 1) {
      expect((await startReading(await addDocument(application, "electricity_bill"), coordinator)).error).toBeNull();
    }
    const bill = await addDocument(application, "electricity_bill");
    expect((await startReading(bill, coordinator)).error?.hint).toBe("too_fast");
    expect(must(await admin.from("extraction_runs").select("id").eq("document_id", bill))).toEqual([]);
    expect((await startReading(bill, owner)).error).toBeNull();
  }, 60_000);
});

describe("removing a stored file", () => {
  it("is for owners of the same company, with a reason", async () => {
    const document = await addDocument(await addApplication(), "other");
    for (const member of [officeAdmin, coordinator]) {
      expect((await remove(member, document)).error?.message).toBe("Only an owner can remove a stored file.");
    }
    expect((await remove(field, document)).error).not.toBeNull();
    expect((await remove(outsider, document)).error?.message).toBe("That document was not found.");
    expect((await remove(owner, document, " x ")).error?.message).toBe("Give a reason of 3 to 500 characters.");
    expect((await owner.client.rpc("confirm_file_deleted", { p_document_id: document })).error?.code).toBe("42501");
    expect((await load(document)).file_removal_at).toBeNull();
  });

  it("keeps the record and its history, and closes the review", async () => {
    const document = await addDocument(await addApplication(), "bank_proof");
    expect((await admin.rpc("confirm_file_deleted", { p_document_id: document })).error?.code).toBe("P0002");
    expect((await remove(owner, document)).error).toBeNull();
    expect(await load(document)).toMatchObject({
      status: "rejected", reviewed_by: owner.id, rejection_reason: "File removed: Uploaded for the wrong customer",
      file_removal_by: owner.id, file_removal_reason: "Uploaded for the wrong customer", file_deleted_at: null, original_name: "file.pdf",
    });

    // The storage did not answer: asking again keeps the first reason.
    expect((await remove(owner, document, "Another reason")).error).toBeNull();
    await admin.rpc("confirm_file_deleted", { p_document_id: document }).throwOnError();
    expect(await load(document)).toMatchObject({ file_removal_reason: "Uploaded for the wrong customer", file_deleted_at: expect.any(String) });
    expect((await remove(owner, document)).error?.message).toBe("This file was already removed.");

    const changes = must(
      await admin.from("audit_log").select("actor_id, after").eq("entity", "documents").eq("entity_id", document).eq("action", "update").order("at"),
    );
    expect(changes[0]).toMatchObject({ actor_id: owner.id, after: { file_removal_reason: "Uploaded for the wrong customer" } });
    expect(must(await owner.client.from("document_list").select("file_removed").eq("id", document).single()).file_removed).toBe(true);
    expect((await startReading(document)).error?.code).toBe("P0002");
  });

  it("never takes the file of a verified document while the application is open or on hold", async () => {
    const application = await addApplication();
    const document = await addDocument(application, "other");
    await owner.client.rpc("review_document", { p_document_id: document, p_decision: "verified" }).throwOnError();
    const refused = "This document is verified and its application is open, so its file must stay.";
    expect((await remove(owner, document)).error?.message).toBe(refused);
    const setStatus = (p_status: "open" | "on_hold" | "withdrawn") =>
      owner.client.rpc("set_application_status", { p_id: application, p_status, p_reason: "Customer asked" }).throwOnError();
    await setStatus("on_hold");
    expect((await remove(owner, document)).error?.message).toBe(refused);

    await setStatus("withdrawn");
    expect((await remove(owner, document)).error).toBeNull();
    expect((await load(document)).status).toBe("verified");
    // Back in review it would be checked without a file.
    await setStatus("open");
    expect((await owner.client.rpc("reopen_document_review", { p_document_id: document, p_reason: "Look again" })).error?.message)
      .toBe("The file of this document was removed. Upload a new copy.");
  });

  it("keeps the evidence of a recorded stage while the application is open", async () => {
    const application = await addApplication();
    const document = await addDocument(application, "stage_evidence");
    const stages = must(await admin.from("scheme_stages").select("id").order("position").limit(2));
    await admin.from("stage_events").insert({
      org_id: org, application_id: application, from_stage_id: stages[0].id, to_stage_id: stages[1].id, kind: "advance",
      occurred_on: "2026-12-01", source: "internal", recorded_by: owner.id, evidence_document_id: document,
    }).throwOnError();
    expect((await remove(owner, document)).error?.message).toMatch(/evidence for a recorded stage/);
  });

  it("waits for a running reading, and lets the same file be uploaded again afterwards", async () => {
    const application = await addApplication();
    const sha256 = randomBytes(32).toString("hex");
    const document = await addDocument(application, "identity_proof", sha256);
    const run = must(await startReading(document));
    expect((await remove(owner, document)).error?.message).toMatch(/still being read/);
    await admin.from("extraction_runs").update({ status: "failed", error_code: "timeout", finished_at: new Date().toISOString() }).eq("id", run).throwOnError();
    expect((await remove(owner, document)).error).toBeNull();
    await expect(addDocument(application, "identity_proof", sha256)).resolves.toBeTruthy();
  });
});
