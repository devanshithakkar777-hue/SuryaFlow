/** Attention rules, thresholds and acknowledgements, checked with real sessions against the local Supabase stack. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { todayInIndia } from "@/lib/format";
import type { StaffRole } from "@/modules/identity/roles";
import { MONITORING_CASES } from "../monitoring-eval/cases";
import { runMonitoringCases, type CaseResult } from "../monitoring-eval/run";

type Client = SupabaseClient<Database>;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("Monitoring tests only run against a local Supabase.");
}
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin: Client = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY ?? "", options);
const DAY = 86_400_000;
const inDays = (days: number) => todayInIndia(new Date(Date.now() + days * DAY));

function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  return result.data as NonNullable<T>;
}

describe("synthetic monitoring cases", () => {
  let results: Map<string, CaseResult>;
  beforeAll(async () => {
    results = new Map((await runMonitoringCases(admin, MONITORING_CASES)).map((result) => [result.id, result]));
  }, 120_000);

  it.each(MONITORING_CASES.map((item) => [item.id, item.what] as const))("%s: %s", (id) => {
    const { expected, actual } = results.get(id)!;
    expect(actual.state).toBe(expected.state);
    expect([...actual.reasons].sort()).toEqual([...expected.reasons].sort());
  });
});

describe("thresholds, access and acknowledgements", () => {
  const people = {} as Record<StaffRole | "outsider", { id: string; client: Client }>;
  let orgId: string;
  let applicationId: string;

  async function addPerson(key: StaffRole | "outsider", org: string, role: StaffRole) {
    const email = `monitor-${key}-${randomUUID()}@test.local`;
    const password = randomUUID();
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (created.error) throw created.error;
    const id = created.data.user.id;
    must(await admin.from("profiles").insert({ id, org_id: org, full_name: `Monitor ${key}`, email, role }).select("id"));
    const client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
    const session = await client.auth.signInWithPassword({ email, password });
    if (session.error) throw session.error;
    people[key] = { id, client };
  }
  const reasons = async (client = people.owner.client) =>
    must(await client.from("application_attention").select("kind, condition_key").eq("application_id", applicationId));
  const kinds = async () => (await reasons()).map((row) => row.kind).sort();
  const queue = async (client = people.owner.client) =>
    must(await client.from("attention_queue").select("application_id, state, all_acknowledged"));

  beforeAll(async () => {
    const orgs = must(await admin.from("organisations").insert([{ name: "Monitor one" }, { name: "Monitor two" }]).select("id"));
    orgId = orgs[0].id;
    await Promise.all([
      ...(["owner", "office_admin", "coordinator", "field"] as const).map((role) => addPerson(role, orgId, role)),
      addPerson("outsider", orgs[1].id, "owner"),
    ]);
    const { client } = people.coordinator;
    const customerId = must(await client.rpc("save_customer", { p_full_name: "Test Customer", p_phone: "9876543210", p_email: "" }));
    applicationId = must(
      await client.rpc("create_application", {
        p_customer_id: customerId, p_scheme_code: "PMSG", p_utility_code: "MGVCL", p_consumer_number: "70000000001",
        p_site_address: "1 Test Road", p_site_city: "Anand", p_site_pincode: "388001", p_capacity_kwp: 3,
        p_financing: "self", p_owner_id: people.coordinator.id,
      }),
    );
    // Four days without progress: below the default limit of seven.
    must(
      await admin.from("applications")
        .update({ last_progress_at: new Date(Date.now() - 4 * DAY).toISOString() }).eq("id", applicationId).select("id"),
    );
  }, 60_000);

  it("applies the thresholds an owner sets, and lets nobody else set them", async () => {
    const settings = { p_inactivity_days: 4, p_external_wait_days: 20, p_document_grace_days: 0, p_official_warning_days: 5 };
    expect(await kinds()).toEqual([]);
    for (const role of ["office_admin", "coordinator", "field"] as const) {
      expect((await people[role].client.rpc("save_monitoring_settings", settings)).error?.code).toBe("42501");
    }
    expect((await people.owner.client.rpc("save_monitoring_settings", { ...settings, p_inactivity_days: 0 })).error?.code).toBe("23514");
    expect((await people.owner.client.rpc("save_monitoring_settings", settings)).error).toBeNull();
    expect(await kinds()).toEqual(["inactive", "missing_document", "missing_document", "missing_document"]);

    const other = must(await admin.from("organisations").select("inactivity_threshold_days").neq("id", orgId).eq("name", "Monitor two").limit(1).single());
    expect(other.inactivity_threshold_days).toBe(7);
    const audit = must(await people.owner.client.from("audit_log").select("after").eq("entity", "organisations").eq("actor_id", people.owner.id));
    expect(audit).toEqual([{ after: { inactivity_threshold_days: 4, external_wait_threshold_days: 20, document_grace_days: 0, official_warning_days: 5 } }]);
  });

  it("shows nothing to another installer or to a technician", async () => {
    expect(await queue()).toHaveLength(1);
    for (const who of ["outsider", "field"] as const) {
      expect(await reasons(people[who].client)).toEqual([]);
      expect(await queue(people[who].client)).toEqual([]);
    }
  });

  it("sets a reason aside without changing the state, and brings it back on request", async () => {
    const all = await reasons();
    const acknowledge = async (who: keyof typeof people, key: string, days: number, note = "Customer is travelling") =>
      (await people[who].client.rpc("acknowledge_attention", {
        p_application_id: applicationId, p_condition_key: key, p_note: note, p_look_again_on: inDays(days),
      })).error;
    const key = all[0].condition_key!;
    expect((await acknowledge("field", key, 3))?.code).toBe("42501");
    expect((await acknowledge("outsider", key, 3))?.message).toContain("no longer applies");
    expect((await acknowledge("coordinator", key, 15))?.message).toContain("14 days");
    expect((await acknowledge("coordinator", key, 3, " "))?.message).toContain("Say why");
    expect((await acknowledge("coordinator", "inactive:made-up", 3))?.message).toContain("no longer applies");

    for (const { condition_key } of all) expect(await acknowledge("coordinator", condition_key!, 3)).toBeNull();
    expect(await queue()).toEqual([{ application_id: applicationId, state: "needs_attention", all_acknowledged: true }]);
    expect(await acknowledge("coordinator", key, 0, "Customer is back")).toBeNull();
    expect((await queue())[0].all_acknowledged).toBe(false);

    const history = must(await people.owner.client.from("attention_acknowledgements").select("id"));
    expect(history).toHaveLength(all.length + 1);
    expect(must(await people.outsider.client.from("attention_acknowledgements").select("id"))).toEqual([]);
    const { error } = await admin.from("attention_acknowledgements").delete().eq("org_id", orgId);
    expect(error).not.toBeNull();
  });

  it("gives a new cause a new key, so an old acknowledgement does not hide it", async () => {
    const before = (await reasons()).find((row) => row.kind === "inactive")!.condition_key;
    must(
      await admin.from("applications")
        .update({ last_progress_at: new Date(Date.now() - 5 * DAY).toISOString() }).eq("id", applicationId).select("id"),
    );
    expect((await reasons()).find((row) => row.kind === "inactive")!.condition_key).not.toBe(before);
  });

  it("never lets an official limit be set aside", async () => {
    const [stage] = must(await admin.from("scheme_stages").select("id").eq("code", "applied"));
    must(await admin.from("stage_events").insert({
      org_id: orgId, application_id: applicationId, kind: "import", to_stage_id: stage.id, occurred_on: inDays(-10),
      source: "portal_screenshot", note: "Synthetic entry", recorded_by: people.coordinator.id,
    }).select("id"));
    must(await admin.from("applications").update({ current_stage_id: stage.id }).eq("id", applicationId).select("id"));
    const limit = (await reasons()).find((row) => row.kind === "official_deadline")!;
    const { error } = await people.owner.client.rpc("acknowledge_attention", {
      p_application_id: applicationId, p_condition_key: limit.condition_key!, p_note: "Later", p_look_again_on: inDays(1),
    });
    expect(error?.message).toContain("cannot be acknowledged");
  });
});
