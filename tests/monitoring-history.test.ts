/** Loan dates, the log of reasons and escalation, checked with real sessions against the local Supabase stack. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { todayInIndia } from "@/lib/format";
import type { StaffRole } from "@/modules/identity/roles";
import { loanDeadlines, type LoanStep } from "@/modules/monitoring/loan";
import { escalateSchema, loanDateSchema, takeBackSchema } from "@/modules/monitoring/schemas";

type Client = SupabaseClient<Database>;
type Who = StaffRole | "owner2" | "outsider";
type LoanKind = "applied" | "approved" | "rejected" | "first_payment";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) throw new Error("Monitoring tests only run against a local Supabase.");
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin: Client = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY ?? "", options);
const inDays = (days: number) => todayInIndia(new Date(Date.now() + days * 86_400_000));

function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  return result.data as NonNullable<T>;
}

const people = {} as Record<Who, { id: string; client: Client }>;
let orgId: string;
let customerId: string;
let connection = 71_000_000_000;

async function addPerson(key: Who, org: string, role: StaffRole) {
  const email = `history-${key}-${randomUUID()}@test.local`;
  const password = randomUUID();
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;
  must(await admin.from("profiles").insert({ id, org_id: org, full_name: `History ${key}`, email, role }).select("id"));
  const client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
  const session = await client.auth.signInWithPassword({ email, password });
  if (session.error) throw session.error;
  people[key] = { id, client };
}
const addApplication = async (financing: "self" | "loan" = "self") =>
  must(
    await people.coordinator.client.rpc("create_application", {
      p_customer_id: customerId, p_scheme_code: "PMSG", p_utility_code: "MGVCL", p_consumer_number: String(connection++),
      p_site_address: "1 Test Road", p_site_city: "Anand", p_site_pincode: "388001", p_capacity_kwp: 3,
      p_financing: financing, p_owner_id: people.coordinator.id,
    }),
  );

beforeAll(async () => {
  const orgs = must(await admin.from("organisations").insert([{ name: "History one" }, { name: "History two" }]).select("id"));
  orgId = orgs[0].id;
  await Promise.all([
    ...(["owner", "office_admin", "coordinator", "field"] as const).map((role) => addPerson(role, orgId, role)),
    addPerson("owner2", orgId, "owner"),
    addPerson("outsider", orgs[1].id, "owner"),
  ]);
  customerId = must(await people.coordinator.client.rpc("save_customer", { p_full_name: "Test Customer", p_phone: "9876543210", p_email: "" }));
}, 60_000);

describe("log of reasons", () => {
  const log = async (applicationId: string, client = people.owner.client) =>
    must(await client.from("attention_log").select("kind, detail, appeared_at, cleared_at, cleared_status").eq("application_id", applicationId).order("id"));

  it("starts a reason with the change that causes it and ends it with the change that solves it", async () => {
    const id = await addApplication();
    const { client } = people.coordinator;
    must(await client.rpc("save_task", { p_application_id: id, p_title: "Call the customer" }) as { data: string; error: null });
    expect(await log(id)).toMatchObject([{ kind: "unassigned_task", detail: "Call the customer", cleared_at: null }]);

    const task = must(await client.from("tasks").select("id, version").eq("application_id", id).eq("title", "Call the customer").single());
    const { error } = await client.rpc("save_task", {
      p_application_id: id, p_id: task.id, p_title: "Call the customer", p_assignee_id: people.coordinator.id,
    });
    expect(error).toBeNull();
    const [entry, ...more] = await log(id);
    expect(more).toEqual([]);
    expect(entry.cleared_at).not.toBeNull();
    expect(entry.cleared_status).toBe("open");
  });

  it("keeps a reason that time alone brought about, with the day it began, although nobody looked", async () => {
    const id = await addApplication();
    // Written directly, so no rule ran while the days passed.
    must(
      await admin.from("tasks").insert({
        org_id: orgId, application_id: id, title: "Old task", assignee_id: people.coordinator.id, due_on: inDays(-3),
      }).select("id"),
    );
    const [entry] = await log(id);
    expect(entry.kind).toBe("overdue_task");
    expect(todayInIndia(new Date(entry.appeared_at))).toBe(inDays(-2));
  });

  it("says when a reason ended only because the application was put on hold, and starts it anew afterwards", async () => {
    const id = await addApplication();
    const { client } = people.coordinator;
    must(await client.rpc("save_task", { p_application_id: id, p_title: "Unassigned work" }) as { data: string; error: null });
    for (const status of ["on_hold", "open"] as const) {
      expect((await client.rpc("set_application_status", { p_id: id, p_status: status, p_reason: "Customer is away" })).error).toBeNull();
    }
    const entries = await log(id);
    expect(entries.map((entry) => entry.cleared_status)).toEqual(["on_hold", null]);
    expect(entries[1].appeared_at >= entries[0].cleared_at!).toBe(true);
  });

  it("changes nothing when it is compared again, is hidden from others and cannot be written by hand", async () => {
    const id = await addApplication();
    must(await people.coordinator.client.rpc("save_task", { p_application_id: id, p_title: "Unassigned work" }) as { data: string; error: null });
    const before = await log(id);
    for (const who of ["owner", "office_admin", "coordinator"] as const) {
      expect((await people[who].client.rpc("refresh_attention_log")).error).toBeNull();
    }
    expect(await log(id)).toEqual(before);
    for (const who of ["field", "outsider"] as const) expect(await log(id, people[who].client)).toEqual([]);
    expect((await people.field.client.rpc("refresh_attention_log")).error?.code).toBe("42501");
    expect((await people.owner.client.from("attention_log").delete().eq("application_id", id)).error?.code).toBe("42501");
    expect((await admin.from("attention_log").update({ detail: "x" }).eq("application_id", id)).error?.code).toBe("42501");
  });
});

describe("loan dates", () => {
  const record = async (who: Who, id: string, kind: LoanKind, days: number | null, note?: string) =>
    (await people[who].client.rpc("record_loan_event", {
      p_application_id: id, p_kind: kind, p_occurred_on: (days === null ? null : inDays(days)) as string,
      p_source: "customer_confirmation", p_note: note,
    })).error;
  const loan = async (id: string) =>
    must(await people.owner.client.from("application_loans").select("applied_on, approved_on, rejected_on, first_payment_on").eq("application_id", id).single());

  it("lets only an owner or coordinator of the company record them", async () => {
    const id = await addApplication("loan");
    expect((await record("office_admin", id, "applied", -3))?.message).toContain("Only an owner");
    expect((await record("field", id, "applied", -3))?.code).toBe("42501");
    expect((await record("outsider", id, "applied", -3))?.message).toContain("not found");
    expect(await record("coordinator", id, "applied", -3)).toBeNull();
    expect(await record("owner", id, "approved", -2)).toBeNull();
    expect(await loan(id)).toMatchObject({ applied_on: inDays(-3), approved_on: inDays(-2) });
    for (const who of ["field", "outsider"] as const) {
      expect(must(await people[who].client.from("loan_events").select("id"))).toEqual([]);
      expect(must(await people[who].client.from("loan_steps").select("code"))).toEqual([]);
    }
  });

  it("refuses dates that cannot be true, and loans on other applications", async () => {
    const id = await addApplication("loan");
    expect((await record("owner", id, "applied", 1))?.message).toContain("future");
    expect(await record("owner", id, "applied", -5)).toBeNull();
    expect((await record("owner", id, "approved", -6))?.message).toContain("before the loan was applied");
    expect(await record("owner", id, "approved", -3)).toBeNull();
    expect((await record("owner", id, "first_payment", -4))?.message).toContain("before the bank approved");
    expect((await record("owner", id, "rejected", -2))?.message).toContain("other decision");
    expect((await record("owner", id, "applied", -2))?.message).toContain("after a later step");
    expect((await record("owner", await addApplication(), "applied", -2))?.message).toContain("not paid for with a loan");
  });

  it("corrects a date with a new entry and keeps the old one", async () => {
    const id = await addApplication("loan");
    expect(await record("owner", id, "applied", -5)).toBeNull();
    expect((await record("owner", id, "applied", null))?.message).toContain("Say why");
    expect(await record("owner", id, "applied", null, "Wrong customer")).toBeNull();
    expect((await loan(id)).applied_on).toBeNull();
    expect((await record("owner", id, "applied", null, "Again"))?.message).toContain("no such date");
    expect(must(await people.owner.client.from("loan_events").select("id").eq("application_id", id))).toHaveLength(2);
    expect((await admin.from("loan_events").delete().eq("application_id", id)).error).not.toBeNull();
  });

  it("does not show a date for a step nobody dated", async () => {
    const id = await addApplication("loan");
    expect(await record("owner", id, "first_payment", -2)).toBeNull();
    const steps = must(await people.owner.client.from("loan_steps").select("code, done_on, is_done").eq("application_id", id).order("code"));
    expect(steps).toEqual([
      { code: "application", done_on: null, is_done: true },
      { code: "decision", done_on: null, is_done: true },
      { code: "installation", done_on: null, is_done: false },
    ]);
  });

  it("changes neither the stage nor the status", async () => {
    const id = await addApplication("loan");
    const read = async () => must(await admin.from("applications").select("current_stage_id, status").eq("id", id).single());
    const before = await read();
    expect(await record("owner", id, "applied", -5)).toBeNull();
    expect(await read()).toEqual(before);
  });
});

describe("loan limits in words", () => {
  const step = (values: Partial<LoanStep> & Pick<LoanStep, "code">): LoanStep => ({
    label: values.code, official_days: null, internal_days: 15, source_note: "", starts_on: null, done_on: null, is_done: false, ...values,
  });
  it("separates official limits, our own targets, and clocks that have not started", () => {
    const result = loanDeadlines(
      [
        step({ code: "installation", official_days: 30, internal_days: 21 }),
        step({ code: "decision", starts_on: "2026-12-10" }),
        step({ code: "application", official_days: 7, internal_days: 3, starts_on: "2026-12-22" }),
      ],
      "2026-12-27",
    );
    expect(result).toMatchObject([
      { code: "application", state: "running", officialDue: "2026-12-29", ourTarget: "2026-12-25" },
      { code: "decision", state: "passed", officialDue: null, ourTarget: "2026-12-25" },
      { code: "installation", state: "not_started", officialDue: null, ourTarget: null },
    ]);
  });
  it("shows a finished step as done although its limit has passed", () => {
    const [done] = loanDeadlines([step({ code: "application", official_days: 7, starts_on: "2026-12-01", is_done: true, done_on: "2026-12-05" })], "2026-12-27");
    expect(done).toMatchObject({ state: "done", doneOn: "2026-12-05" });
  });
});

describe("escalation", () => {
  const escalate = async (who: Who, id: string, to: Who = "owner", reason = "The customer wants to cancel", due?: string) =>
    (await people[who].client.rpc("escalate_application", { p_application_id: id, p_to: people[to].id, p_reason: reason, p_due_on: due })).error;

  it("gives the owner a task and a notice, records who and why, and changes no status", async () => {
    const id = await addApplication();
    const read = async () => must(await admin.from("applications").select("current_stage_id, status, owner_id").eq("id", id).single());
    const before = await read();
    expect(await escalate("office_admin", id, "owner", "The customer wants to cancel", inDays(2))).toBeNull();
    expect(await read()).toEqual(before);

    const entry = must(
      await people.coordinator.client.from("escalations")
        .select("reason, escalated_to, escalated_by, tasks(title, assignee_id, priority, due_on, status)").eq("application_id", id).single(),
    );
    expect(entry).toEqual({
      reason: "The customer wants to cancel", escalated_to: people.owner.id, escalated_by: people.office_admin.id,
      tasks: { title: "Escalated: The customer wants to cancel", assignee_id: people.owner.id, priority: "high", due_on: inDays(2), status: "open" },
    });
    expect(must(await people.owner.client.from("notifications").select("kind").eq("application_id", id))).toEqual([{ kind: "task_assigned" }]);
    const history = must(await people.owner.client.from("application_activity").select("kind, detail, actor_id").eq("application_id", id).eq("kind", "task_created"));
    expect(history).toContainEqual({ kind: "task_created", detail: "Escalated: The customer wants to cancel", actor_id: people.office_admin.id });
  });

  it("refuses a second one while the first is open, and allows it afterwards", async () => {
    const id = await addApplication();
    expect(await escalate("coordinator", id)).toBeNull();
    expect((await escalate("coordinator", id, "owner2"))?.message).toContain("already escalated");
    const { task_id: task } = must(await admin.from("escalations").select("task_id").eq("application_id", id).single());
    expect((await people.owner.client.rpc("set_task_status", { p_id: task, p_status: "done", p_note: "Agreed a new date" })).error).toBeNull();
    expect(await escalate("coordinator", id, "owner2")).toBeNull();
  });

  it("accepts only another active owner of the same company, a reason, and a live application", async () => {
    const id = await addApplication();
    expect((await escalate("field", id))?.code).toBe("42501");
    expect((await escalate("outsider", id))?.message).toContain("not found");
    expect((await escalate("office_admin", id, "coordinator"))?.message).toContain("Choose an owner");
    expect((await escalate("office_admin", id, "outsider"))?.message).toContain("Choose an owner");
    expect((await escalate("owner", id, "owner"))?.message).toContain("You are the owner");
    expect((await escalate("coordinator", id, "owner", " x "))?.message).toContain("reason");
    expect((await escalate("coordinator", id, "owner", "Too late", inDays(-1)))?.message).toContain("past");
    expect((await people.owner.client.rpc("set_application_status", { p_id: id, p_status: "withdrawn", p_reason: "Customer left" })).error).toBeNull();
    expect((await escalate("coordinator", id))?.message).toContain("closed");
    for (const who of ["field", "outsider"] as const) expect(must(await people[who].client.from("escalations").select("id"))).toEqual([]);
  });
});

describe("forms", () => {
  const applicationId = randomUUID();
  it("asks for what is missing before anything is sent", () => {
    const date = { applicationId, kind: "applied", occurredOn: "2026-12-20", source: "phone_call", note: "" };
    expect(loanDateSchema.safeParse(date).success).toBe(true);
    for (const wrong of [{ kind: "" }, { occurredOn: "" }, { source: "internal" }, { note: "x" }]) {
      expect(loanDateSchema.safeParse({ ...date, ...wrong }).success).toBe(false);
    }
    expect(takeBackSchema.safeParse({ applicationId, kind: "applied", note: "" }).success).toBe(false);
    const escalation = { applicationId, ownerId: randomUUID(), reason: "Decide", dueOn: "" };
    expect(escalateSchema.safeParse(escalation).success).toBe(true);
    for (const wrong of [{ ownerId: "" }, { reason: "" }, { dueOn: "soon" }]) {
      expect(escalateSchema.safeParse({ ...escalation, ...wrong }).success).toBe(false);
    }
  });
});
