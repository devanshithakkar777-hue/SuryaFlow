/** The log of contact from customers and its reminders, checked with real sessions against the local Supabase stack. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { addDays, todayInIndia } from "@/lib/format";
import type { Database } from "@/lib/supabase/database.types";
import { contactSchema, followUpSchema } from "@/modules/communications/schemas";
import type { StaffRole } from "@/modules/identity/roles";

type Client = SupabaseClient<Database>;
type Functions = Database["public"]["Functions"];
type Contact = Functions["record_customer_contact"]["Args"];
type FollowUp = Functions["create_follow_up"]["Args"];
type Person = StaffRole | "outsider";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("Contact tests only run against a local Supabase.");
}
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin: Client = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY ?? "", options);
const run = randomUUID().slice(0, 8);
const today = todayInIndia();

function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  if (result.data == null) throw new Error("Expected data");
  return result.data;
}

const people = {} as { [key in Person]: { id: string; client: Client } };
let customerId: string;
let otherCustomerId: string;
let applicationId: string;

async function addPerson(key: Person, orgId: string, role: StaffRole) {
  const email = `contact-${key}-${run}@test.local`;
  const password = "local-test-password";
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;
  await admin.from("profiles").insert({ id, org_id: orgId, full_name: `Contact ${key}`, email, role }).throwOnError();
  const client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
  const session = await client.auth.signInWithPassword({ email, password });
  if (session.error) throw session.error;
  people[key] = { id, client };
}

const log = (who: Person, changes: Partial<Contact> = {}) =>
  people[who].client.rpc("record_customer_contact", {
    p_customer_id: customerId,
    p_application_id: applicationId,
    p_channel: "phone",
    p_topic: "documents",
    p_summary: "Asked which documents we still need",
    p_contacted_on: today,
    ...changes,
  });
const logError = async (who: Person, changes: Partial<Contact> = {}) => (await log(who, changes)).error?.message;
const withdraw = async (who: Person, id: string, reason: string) =>
  (await people[who].client.rpc("withdraw_customer_contact", { p_contact_id: id, p_reason: reason })).error?.message;
const remind = (who: Person, changes: Partial<FollowUp>) =>
  people[who].client.rpc("create_follow_up", {
    p_title: "Call back about the documents",
    p_due_on: addDays(today, 2),
    p_assignee_id: people.coordinator.id,
    ...changes,
  });
const remindError = async (who: Person, changes: Partial<FollowUp>) => (await remind(who, changes)).error?.message;

beforeAll(async () => {
  const orgs = must(
    await admin.from("organisations").insert([{ name: `Contact ${run}` }, { name: `Contact other ${run}` }]).select("id"),
  );
  await Promise.all([
    ...(["owner", "office_admin", "coordinator", "field"] as const).map((role) => addPerson(role, orgs[0].id, role)),
    addPerson("outsider", orgs[1].id, "owner"),
  ]);
  const customer = async () =>
    must(await people.owner.client.rpc("save_customer", { p_full_name: "Contact Customer", p_phone: "9876543210" }));
  customerId = await customer();
  otherCustomerId = await customer();
  applicationId = must(
    await people.owner.client.rpc("create_application", {
      p_customer_id: customerId,
      p_scheme_code: "PMSG",
      p_utility_code: "MGVCL",
      p_consumer_number: "12345678901",
      p_site_address: "1 Test Road",
      p_site_city: "Anand",
      p_site_pincode: "388001",
      p_capacity_kwp: 3,
      p_financing: "self",
      p_owner_id: people.coordinator.id,
    }),
  );
}, 60_000);

describe("contact from a customer", () => {
  it("records who, when and what it was about, for each office role", async () => {
    for (const role of ["owner", "office_admin", "coordinator"] as const) {
      const id = must(await log(role, { p_contact_name: " Son, Rahul ", p_contacted_at: "00:00" }));
      const row = must(await people.owner.client.from("customer_contact_list").select("*").eq("id", id).single());
      expect(row).toMatchObject({
        customer_name: "Contact Customer",
        contact_name: "Son, Rahul",
        channel: "phone",
        topic: "documents",
        contacted_on: today,
        recorded_by_name: `Contact ${role}`,
        withdrawn_at: null,
      });
    }
    expect(await logError("owner", { p_application_id: undefined })).toBeUndefined();
  });

  it("refuses technicians and other companies, and shows them nothing", async () => {
    const id = must(await log("owner"));
    expect(await logError("field")).toBe("Office access is required");
    expect(await logError("outsider")).toBe("That customer was not found.");
    expect(await withdraw("field", id, "Not mine")).toBe("Office access is required");
    expect(await withdraw("outsider", id, "Not mine")).toBe("That contact entry was not found.");
    for (const who of ["field", "outsider"] as const) {
      expect(must(await people[who].client.from("customer_contacts").select("id")), who).toEqual([]);
      expect(must(await people[who].client.from("customer_contact_list").select("id")), who).toEqual([]);
    }
  });

  it("refuses a wrong case, a future time and private numbers", async () => {
    expect(await logError("owner", { p_customer_id: otherCustomerId })).toMatch(/not found for this customer/);
    expect(await logError("owner", { p_contacted_on: addDays(today, 1) })).toMatch(/future/);
    expect(await logError("owner", { p_summary: "  Hi " })).toMatch(/5 to 1,000/);
    expect(await logError("owner", { p_summary: "Gave Aadhaar 2345 6789 0123 on the call" })).toMatch(/Remove the identity/);
    expect(await logError("owner", { p_contact_name: "ABCDE1234F" })).toMatch(/Remove the identity/);
    expect((await log("owner", { p_topic: "weather" })).error?.code).toBe("23514");
  });

  it("cannot be edited. A wrong entry is marked once, with a reason, and stays", async () => {
    const id = must(await log("owner"));
    expect(await withdraw("coordinator", id, " ")).toMatch(/Say why/);
    expect(await withdraw("coordinator", id, "Wrong customer")).toBeUndefined();
    expect(await withdraw("owner", id, "Again wrong")).toMatch(/already withdrawn/);
    const row = must(await people.owner.client.from("customer_contact_list").select("*").eq("id", id).single());
    expect(row).toMatchObject({ withdrawn_reason: "Wrong customer", withdrawn_by_name: "Contact coordinator" });
    expect(row.summary).toBe("Asked which documents we still need");
    expect((await admin.from("customer_contacts").update({ summary: "Changed" }).eq("id", id)).error).not.toBeNull();
    expect((await admin.from("customer_contacts").delete().eq("id", id)).error).not.toBeNull();
  });
});

describe("follow-up reminder", () => {
  it("is a dated task for someone in the office, linked to what it came from", async () => {
    const contact = must(await log("owner"));
    const task = must(await remind("office_admin", { p_contact_id: contact }));
    const row = must(await people.owner.client.from("tasks").select("*").eq("id", task).single());
    expect(row).toMatchObject({
      application_id: applicationId,
      title: "Call back about the documents",
      category: "follow_up",
      due_on: addDays(today, 2),
      assignee_id: people.coordinator.id,
      is_field_task: false,
      status: "open",
    });
    expect(row.instructions).not.toContain("documents we still need");
    const links = must(await people.owner.client.from("customer_follow_ups").select("task_id").eq("contact_id", contact));
    expect(links).toEqual([{ task_id: task }]);
    expect(must(await people.field.client.from("customer_follow_ups").select("task_id"))).toEqual([]);
    expect(must(await people.outsider.client.from("customer_follow_ups").select("task_id"))).toEqual([]);
  });

  it("can come from a saved message", async () => {
    const message = must(
      await people.owner.client.rpc("save_reviewed_message", {
        p_customer_id: customerId,
        p_application_id: applicationId,
        p_category: "progress_update",
        p_language: "en",
        p_template_version: "test",
        p_body: "Hello, here is an update about your application.",
      }),
    );
    expect(await remindError("coordinator", { p_message_id: message })).toBeUndefined();
  });

  it("allows one open reminder per entry, also when two people add it at once, and another after it is done", async () => {
    const contact = must(await log("owner"));
    const results = await Promise.all([
      remind("owner", { p_contact_id: contact }),
      remind("coordinator", { p_contact_id: contact }),
    ]);
    const made = results.filter((result) => !result.error);
    expect(made).toHaveLength(1);
    expect(results.find((result) => result.error)?.error?.message).toMatch(/already has an open reminder/);
    must(
      await admin.from("tasks").select("id").eq("id", made[0].data!).single(),
    );
    const done = await people.coordinator.client.rpc("set_task_status", { p_id: made[0].data!, p_status: "done", p_note: "Called" });
    expect(done.error).toBeNull();
    expect(await remindError("owner", { p_contact_id: contact })).toBeUndefined();
  });

  it("refuses the wrong people, dates and cases", async () => {
    const contact = must(await log("owner"));
    const enquiry = must(await log("owner", { p_application_id: undefined }));
    expect(await remindError("field", { p_contact_id: contact })).toBe("Office access is required");
    expect(await remindError("outsider", { p_contact_id: contact })).toBe("That entry was not found.");
    expect(await remindError("owner", { p_contact_id: contact, p_assignee_id: people.field.id })).toMatch(/from the office/);
    expect(await remindError("owner", { p_contact_id: contact, p_assignee_id: people.outsider.id })).toMatch(/from the office/);
    expect(await remindError("owner", { p_contact_id: contact, p_due_on: addDays(today, -1) })).toMatch(/past/);
    expect(await remindError("owner", { p_contact_id: enquiry })).toMatch(/needs an application/);
    expect(await remindError("owner", {})).toMatch(/Choose the message or the contact/);
  });
});

describe("AI wording on record", () => {
  it("is saved with the message, in English only", async () => {
    const save = (language: "en" | "hi") =>
      people.owner.client.rpc("save_reviewed_message", {
        p_customer_id: customerId,
        p_application_id: applicationId,
        p_category: "progress_update",
        p_language: language,
        p_template_version: "test",
        p_body: "Hello, here is an update about your application.",
        p_wording: "ai",
      });
    const id = must(await save("en"));
    const row = must(await people.owner.client.from("customer_message_list").select("wording").eq("id", id).single());
    expect(row.wording).toBe("ai");
    expect((await save("hi")).error?.message).toMatch(/English only/);
  });
});

describe("the forms", () => {
  it("say which field is wrong before anything is saved", () => {
    const input = {
      customerId: randomUUID(), applicationId: "", channel: "phone", topic: "progress", contactName: "",
      summary: "Asked for news", contactedOn: today, contactedAt: "",
    };
    expect(contactSchema.safeParse(input).success).toBe(true);
    for (const wrong of [{ channel: "" }, { topic: "" }, { summary: "Hi" }, { contactedOn: addDays(today, 1) }, { contactedAt: "25:00" }]) {
      const result = contactSchema.safeParse({ ...input, ...wrong });
      expect(result.error?.issues[0].path, JSON.stringify(wrong)).toEqual(Object.keys(wrong));
    }
    const reminder = { source: "contact", sourceId: randomUUID(), title: "Call", dueOn: addDays(today, -1), assigneeId: randomUUID() };
    expect(followUpSchema.safeParse(reminder).error?.issues[0].path).toEqual(["dueOn"]);
  });
});
