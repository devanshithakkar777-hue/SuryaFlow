/** Who can save and see customer messages, checked with real sessions against the local Supabase stack. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { hasPrivateNumber } from "@/modules/communications/message-check";
import type { StaffRole } from "@/modules/identity/roles";

type Client = SupabaseClient<Database>;
type Functions = Database["public"]["Functions"];
type Save = Functions["save_reviewed_message"]["Args"];
type Record = Functions["record_message_event"]["Args"];
type Person = StaffRole | "outsider";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("Message tests only run against a local Supabase.");
}
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin: Client = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY ?? "", options);
const run = randomUUID().slice(0, 8);
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const BODY = "Hello Test, we are following up on your enquiry.";
const PHONE = "02692 234567";

function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  if (result.data == null) throw new Error("Expected data");
  return result.data;
}

const people = {} as { [key in Person]: { id: string; client: Client } };
let customerId: string;
let applicationId: string;
let otherCustomerId: string;

async function addPerson(key: Person, orgId: string, role: StaffRole) {
  const email = `message-${key}-${run}@test.local`;
  const password = "local-test-password";
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;
  const profile = await admin.from("profiles").insert({ id, org_id: orgId, full_name: `Message ${key}`, email, role });
  if (profile.error) throw profile.error;
  const client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
  const session = await client.auth.signInWithPassword({ email, password });
  if (session.error) throw session.error;
  people[key] = { id, client };
}

const save = (who: Person, changes: Partial<Save> = {}) =>
  people[who].client.rpc("save_reviewed_message", {
    p_customer_id: customerId,
    p_application_id: applicationId,
    p_category: "progress_update",
    p_language: "en",
    p_template_version: "test",
    p_body: BODY,
    ...changes,
  });
const saveError = async (who: Person, changes: Partial<Save> = {}) => (await save(who, changes)).error?.message;
const record = async (who: Person, id: string, kind: Record["p_kind"], changes: Partial<Record> = {}) =>
  (await people[who].client.rpc("record_message_event", { p_message_id: id, p_kind: kind, ...changes })).error?.message;
const sent = { p_channel: "whatsapp", p_sent_on: today } as const;
const statusOf = async (id: string) =>
  must(
    await people.owner.client.from("customer_message_list").select("status, channel, sent_on").eq("id", id).single(),
  );

beforeAll(async () => {
  const orgs = must(
    await admin
      .from("organisations")
      .insert([{ name: `Message ${run}` }, { name: `Message other ${run}` }])
      .select("id"),
  );
  await Promise.all([
    ...(["owner", "office_admin", "coordinator", "field"] as const).map((role) => addPerson(role, orgs[0].id, role)),
    addPerson("outsider", orgs[1].id, "owner"),
  ]);
  const customer = async (who: Person) =>
    must(await people[who].client.rpc("save_customer", { p_full_name: "Test Customer", p_phone: "9876543210" }));
  customerId = await customer("office_admin");
  otherCustomerId = await customer("office_admin");
  applicationId = must(
    await people.office_admin.client.rpc("create_application", {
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

describe("saving a reviewed message", () => {
  it("lets each office role save, and records who reviewed it", async () => {
    for (const role of ["owner", "office_admin", "coordinator"] as const) {
      const id = must(await save(role));
      const row = must(await admin.from("customer_messages").select("*").eq("id", id).single());
      expect(row).toMatchObject({ body: BODY, reviewed_by: people[role].id, application_id: applicationId });
    }
  });

  it("refuses technicians, other installers and visitors", async () => {
    expect(await saveError("field")).toBe("Office access is required");
    expect(await saveError("outsider")).toBe("That customer was not found.");
    const visitor = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
    expect((await visitor.rpc("record_message_event", { p_message_id: randomUUID(), p_kind: "copied" })).error?.code).toBe(
      "42501",
    );
  });

  it("keeps the application, customer and kind of message consistent", async () => {
    expect(await saveError("owner", { p_customer_id: otherCustomerId })).toMatch(/not found for this customer/);
    expect(await saveError("owner", { p_application_id: undefined })).toMatch(/needs an application/);
    expect(
      await saveError("owner", { p_application_id: undefined, p_category: "general_follow_up" }),
    ).toBeUndefined();
  });

  it("refuses unfinished text and private numbers, whatever the app sent", async () => {
    expect(await saveError("owner", { p_body: `${BODY} We will come on [date].` })).toMatch(/square brackets/);
    expect(await saveError("owner", { p_body: "Too short" })).toMatch(/20 to 2,000/);
    expect(await saveError("owner", { p_body: "x".repeat(2001) })).toMatch(/20 to 2,000/);
    must(await admin.from("organisations").update({ contact_phone: PHONE }).eq("name", `Message ${run}`).select("id"));
    const samples: [text: string, isPrivate: boolean][] = [
      ["2345 6789 0123", true],
      ["२३४५ ६७८९ ०१२३", true],
      ["૨૩૪૫૬૭૮૯૦૧૨૩", true],
      ["account 123456789", true],
      ["consumer 12345678901", true],
      ["ABCDE1234F", true],
      ["SBIN0001234", true],
      ["call 9876543210", false],
      ["call +919876543210", false],
      ["call +91 98765 43210", false],
      [`call ${PHONE}`, false],
      ["28-12-2026 at 10:30, SF-0001", false],
    ];
    for (const [text, isPrivate] of samples) {
      expect(hasPrivateNumber(text, PHONE), text).toBe(isPrivate);
      const error = await saveError("owner", { p_body: `${BODY} ${text}` });
      if (isPrivate) expect(error, text).toMatch(/does not belong in a message/);
      else expect(error, text).toBeUndefined();
    }
  });
});

describe("history", () => {
  it("moves from reviewed to copied to recorded as sent, only on a person's word", async () => {
    const id = must(await save("coordinator"));
    expect(await statusOf(id)).toEqual({ status: "reviewed", channel: null, sent_on: null });
    expect(await record("office_admin", id, "copied")).toBeUndefined();
    expect(await statusOf(id)).toMatchObject({ status: "copied", sent_on: null });
    expect(await record("office_admin", id, "recorded_sent")).toMatch(/Choose how/);
    expect(await record("office_admin", id, "recorded_sent", { p_channel: "sms" })).toMatch(/Enter the day/);
    expect(await record("office_admin", id, "recorded_sent", { ...sent, p_sent_on: "2020-01-01" })).toMatch(/before/);
    expect(await record("office_admin", id, "recorded_sent", { ...sent, p_sent_on: "2099-01-01" })).toMatch(/future/);
    expect(await record("office_admin", id, "recorded_sent", sent)).toBeUndefined();
    expect(await statusOf(id)).toEqual({ status: "recorded_sent", channel: "whatsapp", sent_on: today });
    // Copying again changes nothing about the sent entry.
    expect(await record("office_admin", id, "copied")).toBeUndefined();
    expect(await statusOf(id)).toMatchObject({ status: "recorded_sent" });
  });

  it("records one sent entry when two people save it at once", async () => {
    const id = must(await save("owner"));
    const results = await Promise.all([
      record("owner", id, "recorded_sent", sent),
      record("coordinator", id, "recorded_sent", sent),
    ]);
    expect(results.filter((message) => message === undefined)).toHaveLength(1);
    expect(results.filter(Boolean)[0]).toMatch(/already recorded/);
  });

  it("corrects a wrong sent entry with a reason and keeps both", async () => {
    const id = must(await save("owner"));
    expect(await record("owner", id, "sent_withdrawn", { p_note: "Wrong case" })).toMatch(/not recorded as sent/);
    expect(await record("owner", id, "recorded_sent", sent)).toBeUndefined();
    expect(await record("owner", id, "sent_withdrawn")).toMatch(/Say why/);
    expect(await record("owner", id, "sent_withdrawn", { p_note: "Sent to the wrong person" })).toBeUndefined();
    expect(await statusOf(id)).toEqual({ status: "reviewed", channel: null, sent_on: null });
    expect(await record("owner", id, "recorded_sent", { ...sent, p_channel: "sms" })).toBeUndefined();
    const events = must(
      await people.owner.client.from("customer_message_events").select("kind").eq("message_id", id).order("id"),
    );
    expect(events.map((event) => event.kind)).toEqual(["recorded_sent", "sent_withdrawn", "recorded_sent"]);
  });

  it("cannot be read or changed by technicians or other installers", async () => {
    const id = must(await save("owner"));
    must(await admin.from("customer_messages").select("id").eq("id", id).single());
    expect(await record("owner", id, "copied")).toBeUndefined();
    for (const who of ["field", "outsider"] as const) {
      const { client } = people[who];
      expect(must(await client.from("customer_messages").select("id")), who).toEqual([]);
      expect(must(await client.from("customer_message_list").select("id")), who).toEqual([]);
      expect(must(await client.from("customer_message_events").select("id")), who).toEqual([]);
    }
    expect(await record("outsider", id, "copied")).toBe("That message was not found.");
    expect(await record("field", id, "copied")).toBe("Office access is required");
  });

  it("cannot be edited or deleted, even with the server key", async () => {
    const id = must(await save("owner"));
    const mine = people.owner.client.from("customer_messages");
    expect((await mine.update({ body: "Changed text that is long" }).eq("id", id)).error?.code).toBe("42501");
    expect((await mine.delete().eq("id", id)).error?.code).toBe("42501");
    expect((await admin.from("customer_messages").delete().eq("id", id)).error).not.toBeNull();
    expect((await admin.from("customer_messages").update({ body: BODY }).eq("id", id)).error).not.toBeNull();
  });
});

describe("office number", () => {
  it("can be set by the owner only, and only as a phone number", async () => {
    const set = async (who: Person, phone: string) =>
      (await people[who].client.rpc("set_contact_phone", { p_phone: phone })).error?.code;
    expect(await set("coordinator", "9876543210")).toBe("42501");
    expect(await set("field", "9876543210")).toBe("42501");
    expect(await set("owner", "call me")).toBe("23514");
    expect(await set("owner", " 98765 43210 ")).toBeUndefined();
    const own = must(await people.field.client.from("organisations").select("contact_phone").single());
    expect(own.contact_phone).toBe("98765 43210");
    expect(must(await people.outsider.client.from("organisations").select("contact_phone").single())).toEqual({
      contact_phone: null,
    });
  });
});
