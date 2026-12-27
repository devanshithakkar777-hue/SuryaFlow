/** Customer lists, the customer page and duplicate checks, with real sessions against the local Supabase stack. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { addDays, todayInIndia } from "@/lib/format";
import type { Database } from "@/lib/supabase/database.types";
import { installationPlan, type InstallationTask } from "@/modules/customers/installation";
import { currentConsent, describeRecords, getCustomerRecords, listCustomerChanges } from "@/modules/customers/records";
import { consentSchema } from "@/modules/customers/schemas";
import {
  countCustomerViews,
  findPossibleDuplicates,
  getCustomerWorkspace,
  installedOn,
  listCustomerRows,
  listTowns,
  type CustomerFilters,
} from "@/modules/customers/workspace";
import type { StaffRole } from "@/modules/identity/roles";

type Client = SupabaseClient<Database>;
type Person = "owner" | "coordinator" | "field" | "outsider";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("Customer tests only run against a local Supabase.");
}
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin: Client = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY ?? "", options);
const run = randomUUID().slice(0, 8);
const people = {} as Record<Person, { id: string; client: Client }>;
const customers = {} as Record<"asha" | "bharat" | "chetna" | "twin", string>;
const cases = {} as Record<"anand" | "surat" | "bharat", string>;

function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  if (result.data == null) throw new Error("Expected data");
  return result.data;
}

async function addPerson(key: Person, org: string, role: StaffRole) {
  const email = `customers-${key}-${run}@test.local`;
  const password = "local-test-password";
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;
  const profile = await admin.from("profiles").insert({ id, org_id: org, full_name: `Customers ${key}`, email, role });
  if (profile.error) throw profile.error;
  const client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
  const session = await client.auth.signInWithPassword({ email, password });
  if (session.error) throw session.error;
  people[key] = { id, client };
}

const save = async (who: Person, p_full_name: string, p_phone: string, p_email = "") =>
  must(await people[who].client.rpc("save_customer", { p_full_name, p_phone, p_email }));

let connection = 30_000_000_000;
const addCase = async (customerId: string, city: string, owner: "owner" | "coordinator") =>
  must(
    await people.owner.client.rpc("create_application", {
      p_customer_id: customerId,
      p_scheme_code: "PMSG",
      p_utility_code: "MGVCL",
      p_consumer_number: String(connection++),
      p_site_address: "1 Test Road",
      p_site_city: city,
      p_site_pincode: "388001",
      p_capacity_kwp: 3.3,
      p_financing: "self",
      p_owner_id: people[owner].id,
    }),
  );

const filters = (extra: Partial<CustomerFilters> = {}): CustomerFilters => ({
  search: "",
  view: "all",
  town: "",
  ownerId: "",
  sort: "name",
  page: 1,
  ...extra,
});
const names = async (extra: Partial<CustomerFilters> = {}) =>
  (await listCustomerRows(people.owner.client, filters(extra))).customers.map((customer) => customer.full_name);

beforeAll(async () => {
  const orgs = must(
    await admin
      .from("organisations")
      .insert([{ name: `Customers ${run}` }, { name: `Elsewhere ${run}` }])
      .select("id"),
  );
  await Promise.all([
    addPerson("owner", orgs[0].id, "owner"),
    addPerson("coordinator", orgs[0].id, "coordinator"),
    addPerson("field", orgs[0].id, "field"),
    addPerson("outsider", orgs[1].id, "owner"),
  ]);
  customers.asha = await save("owner", "Asha Test Patel", "9876511111", "asha@test.local");
  customers.bharat = await save("owner", "Bharat Test Shah", "9876522222");
  customers.chetna = await save("owner", "Chetna Test Desai", "9876533333");
  customers.twin = await save("outsider", "Asha Test Patel", "9876511111", "asha@test.local");
  cases.anand = await addCase(customers.asha, "Anand", "coordinator");
  cases.surat = await addCase(customers.asha, "Surat", "owner");
  cases.bharat = await addCase(customers.bharat, "Surat", "owner");
  const task = await admin.from("tasks").insert([
    {
      org_id: orgs[0].id,
      application_id: cases.anand,
      title: "Call customer",
      due_on: addDays(todayInIndia(), -2),
      status: "open",
      assignee_id: people.coordinator.id,
    },
  ]);
  if (task.error) throw new Error(task.error.message);
}, 60_000);

describe("customer list", () => {
  it("shows every application of a customer with its towns", async () => {
    const { customers: rows, total } = await listCustomerRows(people.owner.client, filters());
    expect(total).toBe(3);
    const asha = rows.find((row) => row.id === customers.asha)!;
    expect(asha.live).toHaveLength(2);
    expect([...asha.towns].sort()).toEqual(["Anand", "Surat"]);
    expect(rows.find((row) => row.id === customers.chetna)).toMatchObject({
      cases: [],
      attention: 0,
      lastProgressAt: null,
    });
  });

  it("filters by application, attention, town and responsible person", async () => {
    expect(await names({ view: "active" })).toEqual(["Asha Test Patel", "Bharat Test Shah"]);
    expect(await names({ view: "none" })).toEqual(["Chetna Test Desai"]);
    expect(await names({ view: "attention" })).toContain("Asha Test Patel");
    expect(await names({ view: "attention" })).not.toContain("Chetna Test Desai");
    expect(await names({ town: "Anand" })).toEqual(["Asha Test Patel"]);
    expect(await names({ ownerId: people.owner.id })).toEqual(["Asha Test Patel", "Bharat Test Shah"]);
    expect(await names({ search: "98765222" })).toEqual(["Bharat Test Shah"]);
    // A filter narrows the customers. The row still lists all their applications.
    const [asha] = (await listCustomerRows(people.owner.client, filters({ town: "Anand" }))).customers;
    expect(asha.cases).toHaveLength(2);
  });

  it("sorts, and stays empty past the last page", async () => {
    expect(await names({ sort: "-name" })).toEqual(["Chetna Test Desai", "Bharat Test Shah", "Asha Test Patel"]);
    expect(await names({ sort: "added" })).toEqual(["Asha Test Patel", "Bharat Test Shah", "Chetna Test Desai"]);
    expect(await names({ page: 9 })).toEqual([]);
    expect(await listTowns(people.owner.client)).toEqual(["Anand", "Surat"]);
  });

  it("keeps a closed application in the row without counting it as active", async () => {
    const { client } = people.owner;
    const id = await addCase(customers.chetna, "Navsari", "owner");
    const withdrawn = await client.rpc("set_application_status", {
      p_id: id,
      p_status: "withdrawn",
      p_reason: "Customer withdrew",
    });
    expect(withdrawn.error).toBeNull();
    const [chetna] = (await listCustomerRows(client, filters({ search: "chetna" }))).customers;
    expect(chetna.cases).toHaveLength(1);
    expect(chetna).toMatchObject({ live: [], attention: 0, blocked: 0 });
  });

  it("counts the customers of each view, for the caller only", async () => {
    const { client } = people.owner;
    const counts = await countCustomerViews(client);
    for (const view of ["all", "active", "attention", "none"] as const) {
      expect([view, counts[view]]).toEqual([view, (await listCustomerRows(client, filters({ view }))).total]);
    }
    expect(await countCustomerViews(people.outsider.client)).toEqual({ all: 1, active: 0, attention: 0, none: 1 });
    expect(await countCustomerViews(people.field.client)).toEqual({ all: 0, active: 0, attention: 0, none: 0 });
  });

  it("shows nothing of another company, and nothing to a technician", async () => {
    const other = await listCustomerRows(people.outsider.client, filters());
    expect(other.customers.map((row) => row.id)).toEqual([customers.twin]);
    expect((await listCustomerRows(people.field.client, filters())).total).toBe(0);
  });
});

describe("customer page", () => {
  it("brings together installations, open tasks and what needs attention", async () => {
    const asha = await getCustomerWorkspace(people.coordinator.client, customers.asha);
    expect(asha!.applications.map((item) => [item.site_city, item.owner.full_name, item.installation.state])).toEqual([
      ["Surat", "Customers owner", "none"],
      ["Anand", "Customers coordinator", "none"],
    ]);
    // Both open applications also carry the task the system creates for the documents they need.
    expect(asha!.tasks.map((item) => item.title)).toEqual([
      "Call customer",
      "Collect the documents needed next",
      "Collect the documents needed next",
    ]);
    expect(asha!.attention[0]).toMatchObject({ applicationId: cases.anand, priority: "urgent" });
  });

  it("works for a customer with no application", async () => {
    const id = await save("owner", "Dev Test Rana", "9876544444");
    expect(await getCustomerWorkspace(people.owner.client, id)).toMatchObject({
      applications: [],
      documents: [],
      tasks: [],
      attention: [],
    });
  });

  it("does not exist for another company or a technician", async () => {
    expect(await getCustomerWorkspace(people.outsider.client, customers.asha)).toBeNull();
    expect(await getCustomerWorkspace(people.field.client, customers.asha)).toBeNull();
  });

  it("takes the installation date from the record, unless the case was moved back", () => {
    const event = (kind: string, code: string, recorded_at: string) => ({
      kind,
      occurred_on: recorded_at.slice(0, 10),
      recorded_at,
      stage: { code },
    });
    const installed = event("advance", "installed", "2026-12-10T10:00:00Z");
    expect(installedOn([event("advance", "onboarded", "2026-12-01T10:00:00Z")])).toBeNull();
    expect(installedOn([installed])).toBe("2026-12-10");
    const movedBack = event("move_back", "agreement_approved", "2026-12-11T10:00:00Z");
    expect(installedOn([movedBack, installed])).toBeNull();
    expect(installedOn([event("advance", "installed", "2026-12-12T10:00:00Z"), movedBack, installed])).toBe(
      "2026-12-12",
    );
  });
});

describe("possible duplicates", () => {
  const look = (query: Parameters<typeof findPossibleDuplicates>[1]) =>
    findPossibleDuplicates(people.owner.client, query);

  it("finds the same number, email or name, whatever the capitals", async () => {
    expect(await look({ fullName: "asha test patel", phone: "9876522222", email: "ASHA@test.local" })).toEqual([
      { id: customers.asha, fullName: "Asha Test Patel", phone: "9876511111", same: ["email", "name"] },
      { id: customers.bharat, fullName: "Bharat Test Shah", phone: "9876522222", same: ["mobile number"] },
    ]);
  });

  it("never names the customer itself or one of another company", async () => {
    expect(
      await look({ id: customers.asha, fullName: "Asha Test Patel", phone: "9876511111", email: "asha@test.local" }),
    ).toEqual([]);
    expect(await findPossibleDuplicates(people.outsider.client, { phone: "9876522222" })).toEqual([]);
  });

  it("reads % and _ as plain characters", async () => {
    expect(await look({ fullName: "%", email: "asha_test.local" })).toEqual([]);
    expect(await look({ fullName: undefined, phone: undefined, email: "" })).toEqual([]);
  });
});

describe("planned installation", () => {
  const today = "2026-12-27";
  const task = (extra: Partial<InstallationTask>): InstallationTask => ({
    id: "t",
    application_id: "a",
    status: "open",
    due_on: null,
    visit_on: null,
    visit_from: null,
    visit_to: null,
    completed_at: null,
    assignee: { full_name: "Tara" },
    ...extra,
  });

  it("names the day and the technician of the next installation task", () => {
    const later = task({ id: "later", visit_on: "2027-01-04" });
    const next = task({ id: "next", visit_on: "2026-12-28", visit_from: "10:00:00", assignee: { full_name: "Uma" } });
    expect(installationPlan([later, next], null, today)).toEqual({
      state: "planned", on: "2026-12-28", from: "10:00:00", to: null, technician: "Uma", taskId: "next",
    });
  });

  it("says when the day has passed, is missing, or the work is blocked, finished or not planned", () => {
    const state = (extra: Partial<InstallationTask>) => installationPlan([task(extra)], null, today).state;
    expect(state({ visit_on: "2026-12-26" })).toBe("late");
    expect(state({ visit_on: today })).toBe("planned");
    expect(state({ due_on: "2026-12-30", assignee: null })).toBe("no_date");
    expect(state({ status: "blocked", visit_on: "2026-12-30" })).toBe("blocked");
    expect(state({ status: "done", completed_at: "2026-12-20T10:00:00Z" })).toBe("finished");
    expect(state({ status: "cancelled", visit_on: "2026-12-30" })).toBe("none");
    expect(installationPlan([], null, today)).toMatchObject({ state: "none", technician: null, taskId: null });
  });

  it("goes by the recorded stage once the system is installed", () => {
    const open = task({ visit_on: "2026-12-30" });
    expect(installationPlan([open], "2026-12-20", today)).toMatchObject({ state: "installed", on: "2026-12-20", taskId: null });
  });

  it("reaches the customer page from a real task", async () => {
    const day = addDays(todayInIndia(), 3);
    must(
      await people.owner.client.rpc("save_task", {
        p_application_id: cases.surat, p_title: "Install the system", p_category: "installation",
        p_assignee_id: people.field.id, p_visit_on: day,
      }),
    );
    const asha = await getCustomerWorkspace(people.coordinator.client, customers.asha);
    const surat = asha!.applications.find((item) => item.id === cases.surat)!;
    expect(surat.installation).toMatchObject({ state: "planned", on: day, technician: "Customers field" });
    expect(surat).toMatchObject({ step: 1, stepCount: 15 });
  });
});

describe("customer records", () => {
  const note = (p_customer_id: string, p_body = "Call after 6 pm") => ({ p_id: randomUUID(), p_customer_id, p_body });
  const consent = (extra: Record<string, string> = {}) => ({
    p_id: randomUUID(), p_customer_id: customers.bharat, p_purpose: "messages", p_decision: "agreed",
    p_decided_on: todayInIndia(), p_method: "phone", ...extra,
  });

  it("shows coordinators who changed the contact details, from what to what", async () => {
    const { client } = people.coordinator;
    const id = await save("owner", "Esha Test Rao", "9876555555");
    await client.rpc("save_customer", { p_id: id, p_full_name: "Esha Test Rao", p_phone: "9876555556", p_email: "e@test.local" }).throwOnError();
    // Saving without a change adds nothing.
    await client.rpc("save_customer", { p_id: id, p_full_name: "Esha Test Rao", p_phone: "9876555556", p_email: "e@test.local" }).throwOnError();
    const changes = await listCustomerChanges(client, id);
    expect(changes.map(({ field, old_value, new_value, actor_id }) => [field, old_value, new_value, actor_id])).toEqual([
      ["email", null, "e@test.local", people.coordinator.id],
      ["phone", "9876555555", "9876555556", people.coordinator.id],
      ["added", null, null, people.owner.id],
    ]);
    expect(describeRecords(await getCustomerRecords(client, id)).map((event) => `${event.author} ${event.text}`)).toEqual([
      "Customers coordinator changed the email from empty to e@test.local",
      "Customers coordinator changed the mobile number from 9876555555 to 9876555556",
      "Customers owner added the customer",
    ]);
  });

  it("keeps the changes from a technician and another company", async () => {
    for (const who of ["field", "outsider"] as const) {
      await expect(listCustomerChanges(people[who].client, customers.asha)).rejects.toThrow("Could not load");
    }
  });

  it("saves a note once, for the office only, and never edits it", async () => {
    const { client } = people.coordinator;
    const args = note(customers.bharat);
    expect((await Promise.all([client.rpc("add_customer_note", args), client.rpc("add_customer_note", args)])).map((r) => r.error)).toEqual([null, null]);
    expect((await getCustomerRecords(client, customers.bharat)).notes).toMatchObject([{ body: "Call after 6 pm", author: "Customers coordinator" }]);
    expect((await client.rpc("add_customer_note", note(customers.bharat, " "))).error?.message).toContain("2 to 2000");
    for (const who of ["field", "outsider"] as const) {
      expect((await people[who].client.rpc("add_customer_note", note(customers.bharat))).error).not.toBeNull();
      expect(must(await people[who].client.from("customer_notes").select("id").eq("customer_id", customers.bharat))).toEqual([]);
    }
    expect((await client.from("customer_notes").delete().eq("id", args.p_id)).error).not.toBeNull();
    expect((await admin.from("customer_notes").update({ body: "Changed" }).eq("id", args.p_id)).error?.message).toContain("append-only");
  });

  it("keeps every answer about consent and counts the newest", async () => {
    const { client } = people.coordinator;
    const current = async () =>
      currentConsent((await getCustomerRecords(client, customers.bharat)).consents).map(({ purpose, latest }) => [purpose, latest?.decision ?? null]);
    expect(await current()).toEqual([["details", null], ["ai_reading", null], ["messages", null]]);
    expect((await client.rpc("record_customer_consent", consent({ p_decision: "withdrawn" }))).error?.message).toContain("Only a recorded agreement");
    await client.rpc("record_customer_consent", consent()).throwOnError();
    await client.rpc("record_customer_consent", consent({ p_decision: "withdrawn", p_note: "Asked us to stop" })).throwOnError();
    expect(await current()).toEqual([["details", null], ["ai_reading", null], ["messages", "withdrawn"]]);
    const records = await getCustomerRecords(client, customers.bharat);
    expect(records.consents).toHaveLength(2);
    expect(describeRecords(records)[0].text).toContain('"Send updates about the application": withdrawn on');
  });

  it("refuses consent from the wrong people, for a future day or without a method", async () => {
    const { client } = people.owner;
    const tomorrow = addDays(todayInIndia(), 1);
    expect((await client.rpc("record_customer_consent", consent({ p_decided_on: tomorrow }))).error?.message).toContain("future");
    expect((await client.rpc("record_customer_consent", consent({ p_method: "guess" }))).error?.message).toContain("how they told you");
    for (const who of ["field", "outsider"] as const) {
      expect((await people[who].client.rpc("record_customer_consent", consent())).error).not.toBeNull();
      expect(must(await people[who].client.from("customer_consents").select("id").eq("customer_id", customers.bharat))).toEqual([]);
    }
    const form = { customerId: customers.bharat, consentId: randomUUID(), purpose: "details", decision: "agreed", method: "phone", note: "" };
    expect(consentSchema.safeParse({ ...form, decidedOn: todayInIndia() }).success).toBe(true);
    expect(consentSchema.safeParse({ ...form, decidedOn: tomorrow }).success).toBe(false);
  });
});
