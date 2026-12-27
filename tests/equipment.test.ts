/** The equipment record and the previous and new values in the history, against the local Supabase stack. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { changesOf, type AuditRow } from "@/modules/activity/changes";
import { saveEquipmentSchema } from "@/modules/applications/schemas";
import type { StaffRole } from "@/modules/identity/roles";

type Client = SupabaseClient<Database>;
type Who = StaffRole | "outsider";
type Save = Database["public"]["Functions"]["save_equipment"]["Args"];

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("Equipment tests only run against a local Supabase.");
}
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin: Client = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY ?? "", options);
const run = randomUUID().slice(0, 8);
const people = {} as Record<Who, { id: string; client: Client }>;
let customerId: string;
let first: string;
let second: string;
let connection = Number(`7${Date.now().toString().slice(-9)}0`);

function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  if (result.data == null) throw new Error("Expected data");
  return result.data;
}

async function addPerson(key: Who, org: string, role: StaffRole) {
  const email = `equipment-${key}-${run}@test.local`;
  const password = "local-test-password";
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;
  await admin.from("profiles").insert({ id, org_id: org, full_name: `Equipment ${key}`, email, role }).throwOnError();
  const client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
  const session = await client.auth.signInWithPassword({ email, password });
  if (session.error) throw session.error;
  people[key] = { id, client };
}

const details = () => ({
  p_utility_code: "MGVCL", p_consumer_number: String(connection++), p_site_address: "1 Test Road", p_site_city: "Anand",
  p_site_pincode: "388001", p_capacity_kwp: 3, p_financing: "self" as const, p_owner_id: people.coordinator.id,
});
const newApplication = async (customer = customerId, who: Who = "owner") =>
  must(await people[who].client.rpc("create_application", { p_customer_id: customer, p_scheme_code: "PMSG", ...details(), p_owner_id: people[who].id }));

/** Returns the refusal, or null. */
async function save(who: Who, values: Partial<Save> = {}) {
  const { error } = await people[who].client.rpc("save_equipment", {
    p_id: randomUUID(), p_application_id: first, p_kind: "inverter", p_make: "Sample Power", p_model: "SP-3K",
    p_quantity: 1, p_serial_numbers: [], ...values,
  });
  return error?.message ?? null;
}
const row = async (id: string) => must(await admin.from("application_equipment").select("*").eq("id", id).single());
const history = async (application: string, kind: string) =>
  must(await people.owner.client.from("application_activity").select("at, application_id, kind, detail")
    .eq("application_id", application).eq("kind", kind).order("at"));
const audit = async (application: string) =>
  must(await people.owner.client.from("audit_log").select("at, application_id, entity, before, after")
    .eq("application_id", application).eq("action", "update")) as AuditRow[];
const nameOf = (id: string) => Object.entries(people).find(([, person]) => person.id === id)?.[0] ?? "Former member";

beforeAll(async () => {
  const orgs = must(
    await admin.from("organisations").insert([{ name: `Equipment ${run}` }, { name: `Equipment other ${run}` }]).select("id"),
  );
  await Promise.all([
    ...(["owner", "office_admin", "coordinator", "field"] as const).map((role) => addPerson(role, orgs[0].id, role)),
    addPerson("outsider", orgs[1].id, "owner"),
  ]);
  customerId = must(await people.owner.client.rpc("save_customer", { p_full_name: "Equipment Customer", p_phone: "9876543210" }));
  first = await newApplication();
  second = await newApplication();
});

describe("the equipment record", () => {
  it("is kept by every office role, with tidy serial numbers", async () => {
    for (const role of ["owner", "office_admin", "coordinator"] as const) {
      const id = randomUUID();
      expect(await save(role, { p_id: id, p_make: " Sample Power ", p_quantity: 2, p_serial_numbers: [` ${role}-1 `, ""] })).toBeNull();
      expect(await row(id)).toMatchObject({
        make: "Sample Power", serial_numbers: [`${role.toUpperCase()}-1`], created_by: people[role].id, removed_at: null,
      });
    }
  });

  it("is closed to technicians and to other companies", async () => {
    const id = randomUUID();
    expect(await save("owner", { p_id: id })).toBeNull();
    const { updated_at } = await row(id);
    for (const who of ["field", "outsider"] as const) {
      expect(await save(who)).not.toBeNull();
      expect(await save(who, { p_id: id, p_make: "Changed", p_expected_updated_at: updated_at })).not.toBeNull();
      const removed = await people[who].client.rpc("remove_equipment", { p_id: id, p_reason: "Not mine" });
      expect(removed.error).not.toBeNull();
      expect(must(await people[who].client.from("application_equipment").select("id"))).toEqual([]);
    }
    expect(await row(id)).toMatchObject({ make: "Sample Power", removed_at: null });
  });

  it("saves one entry when the form is sent twice", async () => {
    const id = randomUUID();
    expect(await save("owner", { p_id: id, p_model: "First" })).toBeNull();
    expect(await save("owner", { p_id: id, p_model: "Second" })).toBeNull();
    expect((await row(id)).model).toBe("First");
  });

  it("refuses a serial number that is on another application, for the same type only", async () => {
    const id = randomUUID();
    expect(await save("owner", { p_id: id, p_serial_numbers: ["DUP-100"] })).toBeNull();
    expect(await save("owner", { p_application_id: second, p_serial_numbers: ["dup-100"] })).toMatch(
      /Serial number DUP-100 is already recorded on SF-\d{4,}/,
    );
    expect(await save("owner", { p_application_id: second, p_kind: "net_meter", p_serial_numbers: ["DUP-100"] })).toBeNull();
    // Another company may use the same number, and learns nothing about this one.
    const customer = must(await people.outsider.client.rpc("save_customer", { p_full_name: "Other Customer", p_phone: "9876543211" }));
    const theirs = await newApplication(customer, "outsider");
    expect(await save("outsider", { p_application_id: theirs, p_serial_numbers: ["DUP-100"] })).toBeNull();
    // Once the wrong entry is out, the number is free.
    await people.owner.client.rpc("remove_equipment", { p_id: id, p_reason: "Wrong case" }).throwOnError();
    expect(await save("owner", { p_application_id: second, p_serial_numbers: ["DUP-100"] })).toBeNull();
  });

  it("refuses values that cannot be right", async () => {
    expect(await save("owner", { p_serial_numbers: ["AAA-1", "aaa-1"], p_quantity: 2 })).toContain("entered twice");
    expect(await save("owner", { p_serial_numbers: ["AAA-1", "AAA-2"] })).toContain("more serial numbers than units");
    expect(await save("owner", { p_serial_numbers: ["A B"] })).toContain("3 to 40");
    expect(await save("owner", { p_quantity: 0 })).toContain("quantity");
    expect(await save("owner", { p_make: " " })).toContain("make");
  });

  it("notices a change made by someone else meanwhile", async () => {
    const id = randomUUID();
    await save("owner", { p_id: id });
    const { updated_at } = await row(id);
    expect(await save("coordinator", { p_id: id, p_model: "New", p_expected_updated_at: updated_at })).toBeNull();
    expect(await save("owner", { p_id: id, p_model: "Old", p_expected_updated_at: updated_at })).toContain("Someone changed");
    expect((await row(id)).model).toBe("New");
  });

  it("needs a reason to remove an entry and a live application to change one", async () => {
    const application = await newApplication();
    const id = randomUUID();
    await save("owner", { p_id: id, p_application_id: application });
    const remove = async (reason: string) =>
      (await people.owner.client.rpc("remove_equipment", { p_id: id, p_reason: reason })).error?.message ?? null;
    expect(await remove(" ")).toContain("reason");
    await people.owner.client.rpc("set_application_status", {
      p_id: application, p_status: "withdrawn", p_reason: "Customer stopped", p_expected_status: "open",
    }).throwOnError();
    expect(await remove("Wrong entry")).toContain("closed");
    expect(await save("owner", { p_application_id: application })).toContain("closed");
    expect((await row(id)).removed_at).toBeNull();
  });

  it("reads serial numbers as they are pasted", () => {
    const parse = (serialNumbers: string, quantity = "3") =>
      saveEquipmentSchema.safeParse({
        applicationId: randomUUID(), equipmentId: randomUUID(), expectedUpdatedAt: "", kind: "solar_panel",
        make: "Sample", model: "S-540", quantity, serialNumbers,
      });
    expect(parse("ab-1\r\n ab-2,ab-3 \n").data?.serialNumbers).toEqual(["AB-1", "AB-2", "AB-3"]);
    expect(parse("ab-1\nAB-1").success).toBe(false);
    expect(parse("ab-1\nab-2", "1").success).toBe(false);
    expect(parse("").success).toBe(true);
  });
});

describe("previous and new values in the history", () => {
  it("shows both for a change to the equipment, and the reason for a removal", async () => {
    const application = await newApplication();
    const id = randomUUID();
    await save("owner", { p_id: id, p_application_id: application });
    const { updated_at } = await row(id);
    await save("owner", { p_id: id, p_application_id: application, p_serial_numbers: ["SER-1"], p_expected_updated_at: updated_at });
    await people.owner.client.rpc("remove_equipment", { p_id: id, p_reason: "Entered twice" }).throwOnError();
    expect((await history(application, "equipment_recorded")).map((entry) => entry.detail)).toEqual(["inverter, Sample Power SP-3K"]);
    const [changed] = await history(application, "equipment_changed");
    expect(changesOf(changed as never, await audit(application), nameOf)).toEqual([
      { label: "Serial numbers", from: "Not recorded", to: "SER-1" },
    ]);
    expect((await history(application, "equipment_removed"))[0].detail).toBe("inverter, Sample Power SP-3K: Entered twice");
  });

  it("shows both for a change to the application and to its status", async () => {
    const application = await newApplication();
    const { p_consumer_number, ...rest } = details();
    void p_consumer_number;
    const number = must(await admin.from("applications").select("consumer_number").eq("id", application).single()).consumer_number;
    await people.owner.client.rpc("update_application", {
      ...rest, p_id: application, p_consumer_number: number, p_capacity_kwp: 5, p_financing: "loan", p_owner_id: people.coordinator.id,
    }).throwOnError();
    await people.owner.client.rpc("set_application_status", {
      p_id: application, p_status: "on_hold", p_reason: "Roof repair", p_expected_status: "open",
    }).throwOnError();
    const rows = await audit(application);
    const [entry] = await history(application, "details_updated");
    expect(changesOf(entry as never, rows, nameOf)).toEqual([
      { label: "System size", from: "3 kWp", to: "5 kWp" },
      { label: "Paid for by", from: "Customer pays", to: "Bank loan" },
      { label: "Looked after by", from: "owner", to: "coordinator" },
    ]);
    const [status] = await history(application, "status_changed");
    expect(changesOf(status as never, rows, nameOf)).toEqual([{ label: "Status", from: "Open", to: "On hold" }]);
  });

  it("shows nothing when two records changed at the same moment", () => {
    const at = "2026-12-28T10:00:00Z";
    const task = (from: string) => ({ at, application_id: "a", entity: "tasks", before: { due_on: from }, after: { due_on: "2026-12-30" } });
    const entry = { kind: "task_rescheduled", at, application_id: "a" };
    expect(changesOf(entry, [task("2026-12-28")], nameOf)).toEqual([{ label: "Finish by", from: "28 Dec 2026", to: "30 Dec 2026" }]);
    expect(changesOf(entry, [task("2026-12-28"), task("2026-12-29")], nameOf)).toEqual([]);
  });
});
