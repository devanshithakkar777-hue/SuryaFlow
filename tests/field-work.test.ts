/**
 * Field work rules, with real sessions against the local Supabase stack: who sees a task, what
 * finishing it needs, and that every change leaves a line in its history.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomBytes, randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import type { StaffRole } from "@/modules/identity/roles";

type Client = SupabaseClient<Database>;
type Functions = Database["public"]["Functions"];
type Who = StaffRole | "field2" | "outsider" | "outsiderField";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("These tests only run against a local Supabase.");
}
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin: Client = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY ?? "", options);
const run = randomUUID().slice(0, 8);
const day = (offset: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() + offset * 86_400_000));
const today = day(0);

function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  if (result.data == null) throw new Error("Expected data");
  return result.data;
}

const people = {} as Record<Who, { id: string; client: Client }>;
let orgId: string;

async function addPerson(key: Who, org: string, role: StaffRole) {
  const email = `field-${key.toLowerCase()}-${run}@test.local`;
  const password = "local-test-password";
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;
  await admin.from("profiles").insert({ id, org_id: org, full_name: `Field ${key}`, email, role }).throwOnError();
  const client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
  const session = await client.auth.signInWithPassword({ email, password });
  if (session.error) throw session.error;
  people[key] = { id, client };
}

let connection = Number(`3${Date.now().toString().slice(-9)}0`);
async function newApplication() {
  const { client } = people.owner;
  const customer = must(await client.rpc("save_customer", { p_full_name: "Field Customer", p_phone: "9876543210" }));
  return must(
    await client.rpc("create_application", {
      p_customer_id: customer, p_scheme_code: "PMSG", p_utility_code: "MGVCL",
      p_consumer_number: String(connection++), p_site_address: "1 Test Road", p_site_city: "Anand",
      p_site_pincode: "388001", p_capacity_kwp: 3, p_financing: "self", p_owner_id: people.coordinator.id,
    }),
  );
}

type TaskArgs = Partial<Functions["save_task"]["Args"]>;
const save = (who: Who, args: TaskArgs & { p_application_id: string }) =>
  people[who].client.rpc("save_task", {
    p_title: "Install panels", p_assignee_id: people.field.id, p_due_on: today, ...args,
  });
async function newTask(args: TaskArgs = {}) {
  const applicationId = args.p_application_id ?? (await newApplication());
  return { applicationId, id: must(await save("coordinator", { ...args, p_application_id: applicationId })) };
}
const move = async (who: Who, id: string, status: Functions["set_task_status"]["Args"]["p_status"],
  more: Partial<Functions["set_task_status"]["Args"]> = {}) =>
  (await people[who].client.rpc("set_task_status", { p_id: id, p_status: status, ...more })).error?.message;
const read = async (id: string) => must(await admin.from("tasks").select("*").eq("id", id).single());
const events = async (who: Who, id: string) =>
  must(await people[who].client.from("task_events").select("kind, from_value, to_value, reason, actor_id").eq("task_id", id).order("id"));

async function addFile(who: Who, applicationId: string, taskId: string, type = "site_photo_before") {
  const id = randomUUID();
  const { error } = await people[who].client.rpc("register_document", {
    p_id: id, p_application_id: applicationId, p_document_type: type,
    p_storage_path: `${orgId}/${applicationId}/${id}.jpg`, p_original_name: "roof.jpg", p_mime_type: "image/jpeg",
    p_size_bytes: 10, p_sha256: randomBytes(32).toString("hex"), p_task_id: taskId,
  });
  return { id, error: error?.message };
}

const items = [
  { section: "site_preparation", label: "Roof is clear", required: true },
  { section: "handover", label: "Customer shown the inverter", required: false },
];

beforeAll(async () => {
  const org = async (name: string) =>
    must(await admin.from("organisations").insert({ name: `${name} ${run}` }).select("id").single()).id;
  orgId = await org("Field");
  const other = await org("Field other");
  await Promise.all([
    addPerson("owner", orgId, "owner"), addPerson("office_admin", orgId, "office_admin"),
    addPerson("coordinator", orgId, "coordinator"), addPerson("field", orgId, "field"),
    addPerson("field2", orgId, "field"), addPerson("outsider", other, "owner"),
    addPerson("outsiderField", other, "field"),
  ]);
}, 60_000);

describe("office phone number", () => {
  it("reaches technicians of the same company only, who cannot change it", async () => {
    const phones = async (client: Client) => must(await client.from("organisations").select("id, contact_phone"));
    must(await admin.from("organisations").update({ contact_phone: "0265 234567" }).eq("id", orgId).select("id"));
    expect(await phones(people.field.client)).toEqual([{ id: orgId, contact_phone: "0265 234567" }]);
    // A technician of another company sees their own row, never this one, even when asking for it.
    expect((await phones(people.outsiderField.client)).map((row) => row.contact_phone)).toEqual([null]);
    const asked = await people.outsiderField.client.from("organisations").select("contact_phone").eq("id", orgId);
    expect(asked.data).toEqual([]);
    const signedOut = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
    expect((await signedOut.from("organisations").select("contact_phone")).data ?? []).toEqual([]);

    expect((await people.field.client.rpc("set_contact_phone", { p_phone: "9876543210" })).error?.code).toBe("42501");
    await people.field.client.from("organisations").update({ contact_phone: "9876543210" }).eq("id", orgId);
    expect((await phones(people.field.client))[0].contact_phone).toBe("0265 234567");
  });

  it("is lost as soon as the technician's access is switched off", async () => {
    await admin.from("profiles").update({ is_active: false }).eq("id", people.field2.id).throwOnError();
    const { data } = await people.field2.client.from("organisations").select("contact_phone");
    await admin.from("profiles").update({ is_active: true }).eq("id", people.field2.id).throwOnError();
    expect(data).toEqual([]);
  });
});

describe("planning", () => {
  it("checks dates, the visit window and who may be assigned", async () => {
    const applicationId = await newApplication();
    const refused = async (args: TaskArgs, who: Who = "coordinator") =>
      (await save(who, { p_application_id: applicationId, ...args })).error?.message;
    expect(await refused({ p_due_on: day(-1) })).toContain("due date cannot be in the past");
    expect(await refused({ p_visit_on: day(-1) })).toContain("planned in the past");
    expect(await refused({ p_visit_from: "10:00" })).toContain("Choose the day");
    expect(await refused({ p_visit_on: today, p_visit_from: "10:00", p_visit_to: "09:00" })).toContain("end after");
    expect(await refused({ p_assignee_id: people.outsiderField.id })).toContain("active team member");
    expect(await refused({ p_priority: "urgent" })).toContain("priority");
    expect(await refused({}, "field")).toContain("Office access");
    expect(await refused({}, "outsider")).toContain("live application");
  });

  it("needs a reason to hand over started work or postpone overdue work", async () => {
    const { applicationId, id } = await newTask();
    await move("field", id, "in_progress");
    const change = (args: TaskArgs) => save("office_admin", { p_application_id: applicationId, p_id: id, ...args });
    expect((await change({ p_assignee_id: people.field2.id })).error?.message).toContain("Say why");
    must(await change({ p_assignee_id: people.field2.id, p_reason: "Field is on leave" }));
    expect((await events("owner", id)).at(-1)).toMatchObject({
      kind: "assigned", from_value: people.field.id, to_value: people.field2.id, reason: "Field is on leave",
      actor_id: people.office_admin.id,
    });
    must(await admin.from("tasks").update({ due_on: day(-2) }).eq("id", id).select("id"));
    expect((await change({ p_assignee_id: people.field2.id, p_due_on: day(3) })).error?.message).toContain("overdue");
    must(await change({ p_assignee_id: people.field2.id, p_due_on: day(3), p_reason: "Rain" }));
  });

  it("refuses an edit made from an old copy of the task, and lets only one of two win", async () => {
    const { applicationId, id } = await newTask();
    const { version } = await read(id);
    const results = await Promise.all(
      (["owner", "office_admin"] as const).map((who) =>
        save(who, { p_application_id: applicationId, p_id: id, p_title: `By ${who}`, p_expected_version: version }),
      ),
    );
    const failures = results.filter((result) => result.error);
    expect(failures).toHaveLength(1);
    expect(failures[0].error?.message).toContain("Someone else");
  });
});

describe("what a technician can see", () => {
  it("shows a task, its history and checklist only to the technician who holds it now", async () => {
    const checklist = must(await people.owner.client.rpc("save_checklist_template", { p_name: `See ${randomUUID()}`, p_items: items }));
    const { applicationId, id } = await newTask({ p_checklist_id: checklist });
    const visible = async (who: Who) => {
      const { client } = people[who];
      const [tasks, history, list, sites] = await Promise.all([
        client.from("tasks").select("id").eq("id", id),
        client.from("task_events").select("id").eq("task_id", id),
        client.from("task_checklist_items").select("id").eq("task_id", id),
        client.rpc("my_task_sites"),
      ]);
      return [must(tasks).length, must(history).length > 0, must(list).length,
        must(sites).some((site) => site.task_id === id)];
    };
    expect(await visible("field")).toEqual([1, true, 2, true]);
    for (const who of ["field2", "outsider", "outsiderField"] as const) expect(await visible(who)).toEqual([0, false, 0, false]);
    must(await save("owner", { p_application_id: applicationId, p_id: id, p_assignee_id: people.field2.id }));
    expect(await visible("field")).toEqual([0, false, 0, false]);
    expect(await visible("field2")).toEqual([1, true, 2, true]);
    expect(must(await people.field2.client.from("checklist_templates").select("id"))).toEqual([]);
    expect(must(await people.outsider.client.from("checklist_templates").select("id").eq("id", checklist))).toEqual([]);
  });

  it("shows earlier field photos of the task, but no customer documents", async () => {
    const { applicationId, id } = await newTask();
    const photo = await addFile("field", applicationId, id);
    expect(photo.error).toBeUndefined();
    const bill = await addFile("owner", applicationId, id, "electricity_bill");
    const seen = async (who: Who) =>
      must(await people[who].client.from("documents").select("id").eq("task_id", id)).map((file) => file.id);
    expect(await seen("field2")).toEqual([]);
    must(await save("owner", { p_application_id: applicationId, p_id: id, p_assignee_id: people.field2.id }));
    expect(await seen("field2")).toEqual([photo.id]);
    expect(await seen("field")).toEqual([]);
    expect(await seen("outsiderField")).toEqual([]);
    expect(await seen("owner")).toEqual(expect.arrayContaining([photo.id, bill.id]));
    expect((await addFile("field", applicationId, id)).error).toContain("Not allowed");
  });

  it("drops the customer's details once the work is finished", async () => {
    const { id } = await newTask();
    await move("field", id, "done");
    const mine = people.field.client;
    expect(must(await mine.rpc("my_task_sites")).some((site) => site.task_id === id)).toBe(false);
    const finished = must(await mine.rpc("my_finished_sites")).find((site) => site.task_id === id);
    expect(Object.keys(finished!).sort()).toEqual(["reference_no", "site_city", "task_id"]);
    expect(must(await people.field2.client.rpc("my_finished_sites")).some((site) => site.task_id === id)).toBe(false);
  });
});

describe("doing the work", () => {
  it("records a blocker once, however often it is sent, and clears it when work resumes", async () => {
    const { id } = await newTask();
    expect(await move("field", id, "blocked", { p_note: " " })).toContain("Say what is blocking");
    const report = { p_note: "Gate locked", p_blocker: "no_access" };
    await Promise.all([move("field", id, "blocked", report), move("field", id, "blocked", report)]);
    expect(await move("field", id, "blocked", report)).toBeUndefined();
    expect((await events("field", id)).filter((event) => event.to_value === "blocked")).toEqual([
      { kind: "status", from_value: "open", to_value: "blocked", reason: "Gate locked", actor_id: people.field.id },
    ]);
    expect(await read(id)).toMatchObject({ blocker: "no_access", progress_note: "Gate locked" });
    expect(await move("office_admin", id, "in_progress", { p_note: "Customer will open at 4" })).toBeUndefined();
    expect(await read(id)).toMatchObject({ status: "in_progress", blocker: null });
    // The same problem again is a new event.
    await move("field", id, "blocked", report);
    expect((await events("field", id)).filter((event) => event.to_value === "blocked")).toHaveLength(2);
  });

  it("finishes only with the required checklist items and file", async () => {
    const checklist = must(await people.owner.client.rpc("save_checklist_template", { p_name: `Do ${randomUUID()}`, p_items: items }));
    const { applicationId, id } = await newTask({ p_checklist_id: checklist, p_evidence_required: true });
    expect(await move("field", id, "done")).toContain("1 left");
    const [required] = must(
      await people.field.client.from("task_checklist_items").select("id, position").eq("task_id", id).order("position"),
    );
    const tick = async (who: Who, state: string, note?: string) =>
      (await people[who].client.rpc("set_checklist_item", { p_item_id: required.id, p_state: state, p_note: note })).error?.message;
    for (const who of ["field2", "outsider"] as const) expect(await tick(who, "done")).toContain("not found");
    expect(await tick("field", "not_needed")).toContain("Say why");
    expect(await tick("field", "done")).toBeUndefined();

    expect(await move("field", id, "done")).toContain("needs a photo");
    expect((await addFile("field", applicationId, id)).error).toBeUndefined();
    expect(await move("field", id, "done", { p_outcome: "follow_up" })).toContain("still needs doing");
    expect(await move("field", id, "done", { p_outcome: "follow_up", p_note: "Earthing to redo" })).toBeUndefined();
    expect(await read(id)).toMatchObject({ outcome: "follow_up", review: "waiting" });
    expect(await tick("field", "todo")).toContain("closed");
    // Sent again after a lost connection.
    expect(await move("field", id, "done", { p_outcome: "follow_up", p_note: "Earthing to redo" })).toBeUndefined();
    expect((await events("owner", id)).filter((event) => event.to_value === "done")).toHaveLength(1);
  });

  it("never moves the application's stage or status", async () => {
    const applicationId = await newApplication();
    const state = async () =>
      must(await admin.from("applications").select("status, current_stage_id").eq("id", applicationId).single());
    const before = await state();
    const { id } = await newTask({ p_application_id: applicationId, p_category: "inspection" });
    await move("field", id, "done", { p_note: "DISCOM officer said it looks fine" });
    expect(await state()).toEqual(before);
  });
});

describe("office review", () => {
  const review = async (who: Who, id: string, accept: boolean, reason?: string) =>
    (await people[who].client.rpc("review_task", { p_id: id, p_accept: accept, p_reason: reason })).error?.message;

  it("accepts work or sends it back with a reason", async () => {
    const { id } = await newTask();
    await move("field", id, "done", { p_note: "All done" });
    expect(await review("field", id, true)).toContain("Office access");
    expect(await review("outsider", id, true)).toContain("not found");
    expect(await review("office_admin", id, false)).toContain("done again");
    expect(await review("office_admin", id, false, "Photo is blurred")).toBeUndefined();
    expect(await read(id)).toMatchObject({ status: "open", review: "returned", completed_by: null, progress_note: "Photo is blurred" });
    expect((await events("field", id)).at(-1)).toMatchObject({ kind: "review", to_value: "returned", reason: "Photo is blurred" });

    // Work continues, and the mark stays until it is finished again.
    await move("field", id, "in_progress");
    expect(await read(id)).toMatchObject({ review: "returned" });
    await move("field", id, "done");
    expect(await review("coordinator", id, true)).toBeUndefined();
    expect(await review("coordinator", id, true)).toContain("not waiting");
    expect(await read(id)).toMatchObject({ status: "done", review: "accepted", reviewed_by: people.coordinator.id });
  });

  it("can still be accepted after the application is closed, but not sent back", async () => {
    const { applicationId, id } = await newTask();
    await move("field", id, "done", { p_note: "All done" });
    must(await people.owner.client.rpc("set_application_status", { p_id: applicationId, p_status: "withdrawn", p_reason: "Customer left" }));
    const all = async () =>
      must(await admin.from("tasks").select("id, status, review").eq("application_id", applicationId).order("id"));
    const before = await all();
    // Closing accepts nothing by itself.
    expect(before.find((task) => task.id === id)).toMatchObject({ status: "done", review: "waiting" });

    expect(await review("coordinator", id, false, "Photo is blurred")).toContain("Reopen it before sending work back");
    // A call without a decision counts as sending back, so it cannot reopen the task either.
    const undecided = await people.coordinator.client.rpc("review_task", { p_id: id, p_accept: null as unknown as boolean });
    expect(undecided.error?.message).toContain("Reopen it before sending work back");
    expect(await review("field", id, true)).toContain("Office access");
    expect(await review("outsider", id, true)).toContain("not found");
    expect(await all()).toEqual(before);

    expect(await review("coordinator", id, true)).toBeUndefined();
    expect(await read(id)).toMatchObject({ status: "done", review: "accepted", reviewed_by: people.coordinator.id });
    expect((await events("owner", id)).at(-1)).toMatchObject({ kind: "review", to_value: "accepted", actor_id: people.coordinator.id });
    // No task was added or opened again.
    expect(await all()).toEqual(before.map((task) => (task.id === id ? { ...task, review: "accepted" } : task)));
  });

  it("asks for no review of the office's own work", async () => {
    const { id } = await newTask({ p_assignee_id: people.office_admin.id });
    await move("office_admin", id, "done");
    expect(await read(id)).toMatchObject({ review: null });
  });
});

describe("history and checklists", () => {
  it("cannot be edited, not even by the server", async () => {
    const { id } = await newTask();
    expect((await admin.from("task_events").delete().eq("task_id", id)).error?.message).toContain("append-only");
    expect((await people.owner.client.from("tasks").update({ title: "Changed" }).eq("id", id)).error).not.toBeNull();
    expect((await people.field.client.from("task_checklist_items").update({ state: "done" }).eq("task_id", id)).error).not.toBeNull();
  });

  it("puts hand-overs, new dates and accepted work on the application's timeline, for the office only", async () => {
    const { applicationId, id } = await newTask();
    must(await save("owner", { p_application_id: applicationId, p_id: id, p_assignee_id: people.field2.id }));
    must(await save("owner", { p_application_id: applicationId, p_id: id, p_assignee_id: people.field2.id, p_visit_on: day(1), p_due_on: day(1) }));
    await move("field2", id, "done");
    await people.owner.client.rpc("review_task", { p_id: id, p_accept: true }).throwOnError();
    const kinds = async (who: Who) =>
      must(await people[who].client.from("application_activity").select("kind").eq("application_id", applicationId)).map((row) => row.kind);
    const seen = await kinds("coordinator");
    expect(seen.filter((kind) => kind === "task_assigned")).toHaveLength(1);
    for (const kind of ["task_rescheduled", "task_completed", "task_accepted"]) expect(seen).toContain(kind);
    expect(await kinds("outsider")).toEqual([]);
  });

  it("records the tasks a closing application cancels", async () => {
    const { applicationId, id } = await newTask();
    must(await people.owner.client.rpc("set_application_status", { p_id: applicationId, p_status: "withdrawn", p_reason: "Customer left" }));
    const last = (await events("owner", id)).at(-1);
    expect(last).toMatchObject({ kind: "status", to_value: "cancelled", actor_id: people.owner.id });
    expect(last?.reason).toBeTruthy();
    expect(await move("field", id, "in_progress")).toContain("Ask the office");
  });

  it("refuses a bad template and keeps the copy on a task when the template changes", async () => {
    const { client } = people.office_admin;
    const name = `Copy ${randomUUID()}`;
    const saveList = (args: Partial<Functions["save_checklist_template"]["Args"]>) =>
      client.rpc("save_checklist_template", { p_name: name, p_items: items, ...args });
    expect((await saveList({ p_items: [] })).error?.message).toContain("between 1 and 40");
    expect((await saveList({ p_items: [{ section: "approval", label: "Approved", required: true }] })).error).not.toBeNull();
    expect((await people.field.client.rpc("save_checklist_template", { p_name: "Mine", p_items: items })).error).not.toBeNull();
    const checklist = must(await saveList({}));
    expect((await saveList({})).error?.message).toContain("already exists");
    const { applicationId, id } = await newTask({ p_checklist_id: checklist });
    must(await saveList({ p_id: checklist, p_items: [items[1]] }));
    const copy = must(await client.from("task_checklist_items").select("label").eq("task_id", id).order("position"));
    expect(copy.map((item) => item.label)).toEqual(items.map((item) => item.label));
    expect((await save("owner", { p_application_id: applicationId, p_id: id, p_checklist_id: checklist })).error?.message)
      .toContain("already has a checklist");
  });
});
