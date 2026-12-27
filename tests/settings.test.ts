/** The settings an owner changes, with real sessions against the local Supabase stack. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database, Json } from "@/lib/supabase/database.types";
import { describeMemberEvent } from "@/modules/identity/member-history";
import type { StaffRole } from "@/modules/identity/roles";
import { companySchema, targetSchema } from "@/modules/settings/schemas";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("These tests only run against a local Supabase.");
}
type Client = SupabaseClient<Database>;
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin: Client = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY ?? "", options);
const run = randomUUID().slice(0, 8);
const password = "local-test-password";
const daysAgo = (days: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() - days * 86_400_000));

function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  if (result.data == null) throw new Error("Expected data");
  return result.data;
}

type Person = { id: string; email: string; client: Client };
async function addPerson(org: string, label: string, role: StaffRole): Promise<Person> {
  const email = `settings-${label}-${run}@test.local`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  await admin.from("profiles").insert({ id: data.user.id, org_id: org, full_name: label, email, role }).throwOnError();
  const client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
  const signedIn = await client.auth.signInWithPassword({ email, password });
  if (signedIn.error) throw signedIn.error;
  return { id: data.user.id, email, client };
}

let org: string;
let otherOrg: string;
let applicationId: string;
let owner: Person;
let second: Person;
let coordinator: Person;
let technician: Person;
let outsider: Person;

const setRole = (by: Person, target: Person, role: StaffRole) =>
  by.client.from("profiles").update({ role }).eq("id", target.id).select("role");
const audit = async (entity: string, id: string) =>
  must(
    await owner.client.from("audit_log").select("action, actor_id, before, after").eq("entity", entity).eq("entity_id", id)
      .order("id", { ascending: false }),
  );

beforeAll(async () => {
  const company = async (name: string) =>
    must(await admin.from("organisations").insert({ name: `${name} ${run}` }).select("id").single()).id;
  org = await company("Settings");
  otherOrg = await company("Settings other");
  owner = await addPerson(org, "owner", "owner");
  second = await addPerson(org, "second", "office_admin");
  coordinator = await addPerson(org, "coordinator", "coordinator");
  technician = await addPerson(org, "technician", "field");
  outsider = await addPerson(otherOrg, "outsider", "owner");

  const customer = must(await owner.client.rpc("save_customer", { p_full_name: "Settings Customer", p_phone: "9876543210" }));
  applicationId = must(
    await owner.client.rpc("create_application", {
      p_customer_id: customer, p_scheme_code: "PMSG", p_utility_code: "MGVCL",
      p_consumer_number: `7${Date.now().toString().slice(-9)}1`, p_site_address: "1 Test Road", p_site_city: "Anand",
      p_site_pincode: "388001", p_capacity_kwp: 3, p_financing: "self", p_owner_id: coordinator.id,
    }),
  );
  // Applied two days ago. Written directly, because the real step needs verified documents.
  const stages = must(await admin.from("scheme_stages").select("id, code").in("code", ["onboarded", "applied"]));
  const stage = (code: string) => stages.find((row) => row.code === code)!.id;
  await admin.from("stage_events").insert({
    org_id: org, application_id: applicationId, from_stage_id: stage("onboarded"), to_stage_id: stage("applied"),
    kind: "advance", occurred_on: daysAgo(2), source: "internal", recorded_by: owner.id,
  }).throwOnError();
  await admin.from("applications").update({ current_stage_id: stage("applied") }).eq("id", applicationId).throwOnError();
}, 60_000);

describe("company details (N01)", () => {
  it("lets the owner change them, with an audit entry", async () => {
    must(await owner.client.rpc("save_company_details", { p_name: ` New name ${run} `, p_address: "1 Test Road", p_email: "Office@Test.local" }).then(ok));
    const row = must(await second.client.from("organisations").select("name, address, email").single());
    expect(row).toEqual({ name: `New name ${run}`, address: "1 Test Road", email: "office@test.local" });
    expect((await audit("organisations", org))[0]).toMatchObject({ action: "update", actor_id: owner.id });
  });

  it("refuses everyone else and leaves other companies alone", async () => {
    for (const person of [second, coordinator, technician]) {
      expect((await person.client.rpc("save_company_details", { p_name: "Mine now" })).error?.code).toBe("42501");
    }
    must(await outsider.client.rpc("save_company_details", { p_name: `Other ${run}` }).then(ok));
    expect(must(await owner.client.from("organisations").select("name").single()).name).toBe(`New name ${run}`);
  });

  it("checks the form", () => {
    expect(companySchema.safeParse({ name: "Surya", address: "", email: "" }).success).toBe(true);
    expect(companySchema.safeParse({ name: " ", address: "", email: "" }).success).toBe(false);
    expect(companySchema.safeParse({ name: "Surya", address: "x", email: "nobody" }).success).toBe(false);
  });
});

describe("roles (N03)", () => {
  it("lets the owner change a role, which counts at once and is in the audit log", async () => {
    expect((await second.client.rpc("management_analytics", { p_from: daysAgo(1), p_to: daysAgo(0) })).error).not.toBeNull();
    expect(must(await setRole(owner, second, "owner"))).toEqual([{ role: "owner" }]);
    expect((await second.client.rpc("management_analytics", { p_from: daysAgo(1), p_to: daysAgo(0) })).error).toBeNull();
    const [entry] = await audit("profiles", second.id);
    expect(entry).toMatchObject({ actor_id: owner.id, before: { role: "office_admin" }, after: { role: "owner" } });
    expect(describeMemberEvent(entry)).toBe("Role changed from Office admin to Owner");
  });

  it("lets nobody change their own role or access, even with another owner", async () => {
    expect((await setRole(owner, owner, "coordinator")).error?.message).toMatch(/own role/);
    const off = await owner.client.from("profiles").update({ is_active: false }).eq("id", owner.id).select("id");
    expect(off.error?.message).toMatch(/own role or access/);
  });

  it("keeps the last owner", async () => {
    must(await setRole(owner, second, "office_admin"));
    expect((await setRole(owner, owner, "coordinator")).error).not.toBeNull();
    // The server's own key is held to the same rule.
    const { error } = await admin.from("profiles").update({ role: "coordinator" }).eq("id", owner.id);
    expect(error?.message).toMatch(/active owner/);
  });

  it("does nothing for other roles or another company's owner", async () => {
    for (const person of [second, coordinator, technician, outsider]) {
      const result = await setRole(person, person === second ? coordinator : second, "owner");
      expect(result.error !== null || result.data?.length === 0).toBe(true);
    }
    expect(must(await admin.from("profiles").select("role").eq("id", second.id).single()).role).toBe("office_admin");
  });

  it("does not move someone between office and field while they hold work", async () => {
    // The application came with an automatic task for its owner.
    expect((await setRole(owner, coordinator, "field")).error?.message).toBe(
      "Give their work to someone else first: 1 unfinished task, 1 active application.",
    );
    const task = must(
      await owner.client.rpc("save_task", { p_application_id: applicationId, p_title: "Visit", p_assignee_id: technician.id }),
    );
    expect((await setRole(owner, technician, "coordinator")).error?.message).toMatch(/1 unfinished task, 0 active/);
    await admin.from("tasks").update({ status: "cancelled" }).eq("id", task).throwOnError();
    expect(must(await setRole(owner, technician, "coordinator"))).toEqual([{ role: "coordinator" }]);
    must(await setRole(owner, technician, "field"));
  });
});

describe("password resets (N03)", () => {
  it("records who reset whose password, and never the password", async () => {
    must(await owner.client.rpc("record_password_reset", { p_member_id: coordinator.id }).then(ok));
    must(await owner.client.rpc("record_password_reset", { p_member_id: coordinator.id, p_failed: true }).then(ok));
    const [failed, done] = await audit("profiles", coordinator.id);
    expect(done).toEqual({ action: "password_reset", actor_id: owner.id, before: null, after: null });
    expect(failed.action).toBe("password_reset_failed");
  });

  it("refuses oneself, other roles and another company", async () => {
    const reset = (by: Person, target: Person) => by.client.rpc("record_password_reset", { p_member_id: target.id });
    expect((await reset(owner, owner)).error?.message).toMatch(/own password/);
    expect((await reset(outsider, coordinator)).error?.message).toMatch(/not found/);
    for (const person of [second, technician]) expect((await reset(person, coordinator)).error?.code).toBe("42501");
  });

  it("replaces the old password and ends the sessions that were open", async () => {
    const next = "another-test-password";
    const { error } = await admin.auth.admin.updateUserById(coordinator.id, { password: next });
    expect(error).toBeNull();
    const fresh = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
    expect((await fresh.auth.signInWithPassword({ email: coordinator.email, password })).error).not.toBeNull();
    expect((await fresh.auth.signInWithPassword({ email: coordinator.email, password: next })).error).toBeNull();
    expect((await coordinator.client.auth.refreshSession()).error).not.toBeNull();
  });
});

describe("member history in words", () => {
  const say = (action: string, before: Json | null, after: Json | null) => describeMemberEvent({ action, before, after });
  it("covers each kind of entry", () => {
    expect(say("insert", null, { role: "field", full_name: "Ravi" })).toBe("Added as Field technician");
    expect(say("update", { is_active: true }, { is_active: false })).toBe("Access turned off");
    expect(say("update", { is_active: false }, { is_active: true })).toBe("Access restored");
    expect(say("password_reset", null, null)).toBe("Password reset by an owner");
    expect(say("update", {}, {})).toBeNull();
  });
});

describe("targets (N04)", () => {
  const save = (by: Person, targets: Json, scheme = "PMSG") =>
    by.client.rpc("save_stage_targets", { p_scheme_code: scheme, p_targets: targets });
  const raised = async () =>
    must(
      await owner.client.from("application_attention").select("condition_key").eq("application_id", applicationId)
        .eq("kind", "internal_target"),
    ).length;
  const rows = async () => must(await owner.client.from("stage_targets").select("stage_code, days"));

  it("changes when monitoring raises an application", async () => {
    // Applied two days ago, and the standard target is three days.
    expect(await raised()).toBe(0);
    must(await save(owner, { vendor_selected: 1 }).then(ok));
    expect(await raised()).toBe(1);
    must(await save(owner, { vendor_selected: null }).then(ok));
    expect(await rows()).toEqual([{ stage_code: "vendor_selected", days: null }]);
    expect(await raised()).toBe(0);
    must(await save(owner, { vendor_selected: 3 }).then(ok));
    expect(await rows()).toEqual([]);
  });

  it("belongs to one company and is in the audit log", async () => {
    must(await save(outsider, { vendor_selected: 1 }).then(ok));
    expect(await rows()).toEqual([]);
    expect(await raised()).toBe(0);
    const log = must(await owner.client.from("audit_log").select("action, actor_id").eq("entity", "stage_targets"));
    expect(log.map((entry) => entry.action).sort()).toEqual(["delete", "insert", "update"]);
    expect(new Set(log.map((entry) => entry.actor_id))).toEqual(new Set([owner.id]));
  });

  it("cannot pass the official limit or change an official stage", async () => {
    expect((await save(owner, { vendor_selected: 8 })).error?.message).toMatch(/official limit of 7 days/);
    for (const days of [0, -1, 1.5, 366, 999, "3", true, {}]) {
      expect((await save(owner, { meter_installed: days })).error?.message).toMatch(/whole days from 1 to 365/);
    }
    for (const code of ["applied", "nowhere"]) {
      expect((await save(owner, { [code]: 3 })).error?.message).toMatch(/cannot have a target/);
    }
    // One bad value saves none of them.
    expect((await save(owner, { meter_installed: 5, vendor_selected: 8 })).error).not.toBeNull();
    expect(await rows()).toEqual([]);
    const { error } = await owner.client.from("scheme_stages").update({ official_due_days: 90 }).eq("code", "vendor_selected");
    expect(error?.code).toBe("42501");
  });

  it("is for the owner only", async () => {
    for (const person of [second, technician]) expect((await save(person, { vendor_selected: 1 })).error?.code).toBe("42501");
    expect(must(await technician.client.from("stage_targets").select("id"))).toEqual([]);
  });

  it("checks the form", () => {
    expect(targetSchema(7).parse("")).toBeNull();
    expect(targetSchema(7).parse(" 5 ")).toBe(5);
    for (const value of ["8", "0", "-1", "1.5", "x"]) expect(targetSchema(7).safeParse(value).success).toBe(false);
    expect(targetSchema(null).parse("365")).toBe(365);
    expect(targetSchema(null).safeParse("366").success).toBe(false);
  });
});

/** Functions without a result answer null, which `must` would refuse. */
function ok(result: { error: { message: string } | null }) {
  return { data: true, error: result.error };
}
