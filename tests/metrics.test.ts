/** Checks every analytics figure against records with hand-worked answers, on a local Supabase only. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { todayInIndia } from "@/lib/format";
import type { Database } from "@/lib/supabase/database.types";
import type { StaffRole } from "@/modules/identity/roles";
import { FIGURES, type FigureName } from "@/modules/analytics/figures";
import { addDays } from "@/modules/analytics/filters";
import { recordsSchema, reportSchema } from "@/modules/analytics/report";

type Client = SupabaseClient<Database>;
type Tables = Database["public"]["Tables"];
type Args = Database["public"]["Functions"]["management_analytics"]["Args"];

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("Metric tests only run against a local Supabase.");
}
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin: Client = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY ?? "", options);
const run = randomUUID().slice(0, 8);
const today = todayInIndia();
const day = (offset: number) => addDays(today, offset);
/** A moment on a day in India. */
const at = (offset: number, time = "12:00:00") => `${day(offset)}T${time}+05:30`;

function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  if (result.data == null) throw new Error("Expected data");
  return result.data;
}
function ok(result: { error: { message: string } | null }) {
  if (result.error) throw new Error(result.error.message);
}

async function createCompany(label: string, roles: StaffRole[]) {
  const org = must(await admin.from("organisations").insert({ name: `${label} ${run}` }).select("id").single());
  const members = {} as Record<StaffRole, { id: string; client: Client }>;
  for (const role of roles) {
    const email = `${label}-${role}-${run}@test.local`;
    const { data, error } = await admin.auth.admin.createUser({ email, password: "local-test-password", email_confirm: true });
    if (error) throw error;
    ok(await admin.from("profiles").insert({ id: data.user.id, org_id: org.id, full_name: `${label} ${role}`, email, role }));
    const client = createClient<Database>(url, publishableKey, options);
    ok(await client.auth.signInWithPassword({ email, password: "local-test-password" }));
    members[role] = { id: data.user.id, client };
  }
  const customer = must(
    await admin.from("customers").insert({ org_id: org.id, full_name: `${label} customer`, phone: "9876543210" }).select("id").single(),
  );
  return { orgId: org.id, members, customerId: customer.id };
}
type Company = Awaited<ReturnType<typeof createCompany>>;

let stages: Map<string, { id: string; version: string }>;
let connection = 0;

/** An application with its stage history: [stage, days ago, kind]. */
async function addCase(
  company: Company,
  history: [string, number, ("advance" | "import" | "move_back")?][],
  extra: Partial<Tables["applications"]["Insert"]> = {},
) {
  const id = randomUUID();
  const last = stages.get(history.at(-1)![0])!;
  ok(
    await admin.from("applications").insert({
      id,
      org_id: company.orgId,
      customer_id: company.customerId,
      scheme_version_id: last.version,
      current_stage_id: last.id,
      utility_code: "MGVCL",
      consumer_number: `${run}-${++connection}`,
      site_address: "1 Test Road",
      site_city: "Anand",
      site_pincode: "388001",
      capacity_kwp: 3,
      owner_id: company.members.owner.id,
      created_at: at(-history[0][1]),
      ...extra,
    }),
  );
  ok(
    await admin.from("stage_events").insert(
      history.map(([code, ago, kind = "advance"], index) => ({
        org_id: company.orgId,
        application_id: id,
        kind,
        from_stage_id: index ? stages.get(history[index - 1][0])!.id : null,
        to_stage_id: stages.get(code)!.id,
        occurred_on: day(-ago),
        recorded_at: at(-ago, `12:00:${String(index).padStart(2, "0")}`),
        source: "internal" as const,
        note: "Test entry",
        recorded_by: company.members.owner.id,
      })),
    ),
  );
  return id;
}

async function addDocument(company: Company, applicationId: string, type: string, extra: Partial<Tables["documents"]["Insert"]> = {}) {
  const id = randomUUID();
  const reviewed = extra.status === "verified" || extra.status === "rejected";
  ok(
    await admin.from("documents").insert({
      id,
      org_id: company.orgId,
      application_id: applicationId,
      document_type: type,
      storage_path: `test/${id}`,
      original_name: "test.pdf",
      mime_type: "application/pdf",
      size_bytes: 10,
      sha256: (randomUUID() + randomUUID()).replaceAll("-", ""),
      uploaded_by: company.members.owner.id,
      uploaded_at: at(-10),
      ...(reviewed && { reviewed_by: company.members.owner.id, reviewed_at: at(-8) }),
      ...(extra.status === "rejected" && { rejection_reason: "Blurred" }),
      ...extra,
    }),
  );
  return id;
}

const addTask = async (company: Company, applicationId: string, extra: Partial<Tables["tasks"]["Insert"]>) =>
  ok(await admin.from("tasks").insert({ org_id: company.orgId, application_id: applicationId, title: "Test task", ...extra }));

/** History that happened in the past. The audit log cannot be edited, only added to. */
const addAudit = async (company: Company, applicationId: string, entity: string, entityId: string, status: string, when: string) =>
  ok(
    await admin.from("audit_log").insert({
      org_id: company.orgId, application_id: applicationId, entity, entity_id: entityId, action: "update", after: { status }, at: when,
    }),
  );

async function report(client: Client, args: Partial<Args> = {}) {
  return reportSchema.parse(must(await client.rpc("management_analytics", { p_from: day(-60), p_to: today, ...args })));
}

type RecordArgs = Database["public"]["Functions"]["analytics_records"]["Args"];
async function records(client: Client, figure: FigureName, args: Partial<RecordArgs> = {}) {
  return recordsSchema.parse(
    must(await client.rpc("analytics_records", { p_figure: figure, p_from: day(-60), p_to: today, p_limit: 100, ...args })),
  );
}

/** A reviewed message, with the day it was recorded as sent and whether that entry was withdrawn. */
async function addMessage(company: Company, extra: { application?: string; customer?: string; ago: number; sent?: number; withdrawn?: boolean }) {
  const id = randomUUID();
  const owner = company.members.owner.id;
  ok(
    await admin.from("customer_messages").insert({
      id, org_id: company.orgId, customer_id: extra.customer ?? company.customerId, application_id: extra.application ?? null,
      category: "general_follow_up", language: "en", template_version: "test", body: "A test message for the customer.",
      reviewed_by: owner, reviewed_at: at(-extra.ago),
    }),
  );
  const entry = { org_id: company.orgId, message_id: id, recorded_by: owner };
  if (extra.sent !== undefined) {
    ok(await admin.from("customer_message_events").insert({ ...entry, kind: "recorded_sent", channel: "whatsapp", sent_on: day(-extra.sent) }));
  }
  if (extra.withdrawn) ok(await admin.from("customer_message_events").insert({ ...entry, kind: "sent_withdrawn", note: "Wrong customer" }));
}

let a: Company;
let b: Company;
let c: Company;
let d: Company;
let blank: Company;
let onboarding: string;

beforeAll(async () => {
  const rows = must(await admin.from("scheme_stages").select("id, code, scheme_version_id"));
  stages = new Map(rows.map((row) => [row.code, { id: row.id, version: row.scheme_version_id }]));
  [a, b, c, d, blank] = await Promise.all([
    createCompany("metric-a", ["owner", "office_admin", "coordinator", "field"]),
    createCompany("metric-b", ["owner"]),
    createCompany("metric-c", ["owner", "field"]),
    createCompany("metric-d", ["owner"]),
    createCompany("metric-blank", ["owner"]),
  ]);
  const { coordinator, field } = a.members;

  // Case 1: open, every kind of problem at once.
  onboarding = await addCase(a, [["onboarded", 20]], { last_progress_at: at(-20) });
  const bill = await addDocument(a, onboarding, "electricity_bill", { uploaded_at: at(-4) });
  await addDocument(a, onboarding, "identity_proof", { status: "rejected" });
  for (const code of ["one", "two"]) {
    ok(
      await admin.from("findings").insert({
        org_id: a.orgId, application_id: onboarding, document_id: bill, source: "model", code, severity: "blocker", message: "Mismatch",
      }),
    );
  }
  await addTask(a, onboarding, { status: "blocked", due_on: day(-1), assignee_id: field.id, is_field_task: true });
  await addTask(a, onboarding, { status: "open", due_on: today, assignee_id: field.id, is_field_task: true });
  await addTask(a, onboarding, { status: "in_progress", due_on: day(7), assignee_id: coordinator.id });
  await addTask(a, onboarding, { status: "open", due_on: day(8) });
  await addTask(a, onboarding, { status: "open" });
  await addTask(a, onboarding, { status: "cancelled", due_on: day(-9), assignee_id: field.id });
  const done = { status: "done" as const, assignee_id: field.id, is_field_task: true, completed_by: field.id };
  await addTask(a, onboarding, { ...done, created_at: at(-12), completed_at: at(-10) });
  // Finished before it was created: counted as finished, never as a duration.
  await addTask(a, onboarding, { ...done, is_field_task: false, completed_at: at(-10) });

  // Case 2: documents complete, waiting for an official stage. Another DISCOM and owner.
  const ready = await addCase(a, [["onboarded", 30], ["documents_ready", 26]], {
    owner_id: coordinator.id, utility_code: "DGVCL", last_progress_at: at(-1),
  });
  for (const type of ["electricity_bill", "identity_proof", "bank_proof"]) {
    await addDocument(a, ready, type, { status: "verified" });
  }
  // Two photos rejected and one accepted: nothing to replace.
  await addDocument(a, ready, "site_photo_before", { status: "rejected" });
  await addDocument(a, ready, "site_photo_before", { status: "rejected" });
  await addDocument(a, ready, "site_photo_before", { status: "verified" });

  // Case 3: on hold.
  await addCase(a, [["onboarded", 40]], { status: "on_hold", last_progress_at: at(-40) });

  // Case 4: completed, reopened, completed again. Its waiting file must not count as work.
  const completed = await addCase(a, [["onboarded", 50], ["documents_ready", 45], ["applied", 40]], { status: "completed" });
  await addAudit(a, completed, "applications", completed, "completed", at(-30));
  await addAudit(a, completed, "applications", completed, "open", at(-20));
  await addAudit(a, completed, "applications", completed, "completed", at(-10));
  await addDocument(a, completed, "bank_proof");
  // Case 5: loaded as completed, so the date is unknown.
  await addCase(a, [["onboarded", 50]], { status: "completed" });
  // Case 6: caught up from old records. Case 7: moved back and redone. Neither gives a stage time.
  await addCase(a, [["onboarded", 59], ["applied", 58, "import"]], { status: "withdrawn" });
  await addCase(a, [["onboarded", 59], ["documents_ready", 9], ["onboarded", 8, "move_back"], ["documents_ready", 7]], {
    status: "withdrawn",
  });

  // The same kinds of records in another company.
  const other = await addCase(b, [["onboarded", 3], ["documents_ready", 2]]);
  await addDocument(b, other, "electricity_bill");
  await addTask(b, other, { status: "blocked", due_on: day(-3) });

  // Company C: visits and messages. Its automatic document task is not field work.
  const visited = await addCase(c, [["onboarded", 9]], { last_progress_at: at(-1) });
  const quiet = await addCase(c, [["onboarded", 5]], { last_progress_at: at(-1), utility_code: "DGVCL" });
  const visit = { status: "open" as const, assignee_id: c.members.field.id, is_field_task: true, due_on: day(20) };
  for (const offset of [-3, -1, 0, 1, 7, 8]) await addTask(c, visited, { ...visit, visit_on: day(offset) });
  await addTask(c, visited, visit);
  await addTask(c, visited, { ...visit, status: "blocked", progress_note: "Nobody home" });
  // Office work with a date is not a visit. Neither is a cancelled one.
  await addTask(c, visited, { ...visit, is_field_task: false, visit_on: today });
  await addTask(c, visited, { ...visit, status: "cancelled", visit_on: today });
  const finished = { ...visit, status: "done" as const, completed_by: c.members.field.id, completed_at: at(-1), visit_on: day(-1) };
  await addTask(c, visited, { ...finished, review: "waiting" });
  await addTask(c, visited, { ...finished, review: "accepted", reviewed_by: c.members.owner.id, reviewed_at: at(-1) });
  const second = must(
    await admin.from("customers").insert({ org_id: c.orgId, full_name: "metric-c second", phone: "9876543211" }).select("id").single(),
  );
  await addMessage(c, { application: visited, ago: 6, sent: 5 });
  await addMessage(c, { application: visited, ago: 4, sent: 4 });
  await addMessage(c, { application: quiet, ago: 3, sent: 3, withdrawn: true });
  await addMessage(c, { customer: second.id, ago: 2, sent: 2 });
  await addMessage(c, { customer: second.id, ago: 1 });

  // Company D: installed, with one site photo rejected or waiting and the other missing.
  for (const status of ["rejected", "pending_review"] as const) {
    const installed = await addCase(d, [["onboarded", 30], ["installed", 4]]);
    await addDocument(d, installed, "site_photo_before", { status });
    const bill = await addDocument(d, installed, "electricity_bill", { status: "verified" });
    ok(
      await admin.from("findings").insert({
        org_id: d.orgId, application_id: installed, document_id: bill, source: "model", code: "late", severity: "blocker", message: "Name differs",
      }),
    );
  }
}, 90_000);

describe("visits and messages", () => {
  it("sort unfinished field work by its visit date, and leave office and cancelled work out", async () => {
    const { visits, field } = await report(c.members.owner.client);
    expect(visits).toEqual({ passed: 2, today: 1, next_week: 2, later: 1, unplanned: 2, to_check: 1 });
    const { to_check, ...unfinished } = visits;
    expect(to_check).toBe(1);
    expect(Object.values(unfinished).reduce((sum, value) => sum + value, 0)).toBe(field.unfinished);
  });

  it("count messages by the day staff sent them, and forget a withdrawn entry", async () => {
    const { client } = c.members.owner;
    expect((await report(client)).messages).toEqual({ reviewed: 5, sent: 3, not_sent: 2, customers: 2, cases_without: 1 });
    expect((await report(client, { p_from: day(-5), p_to: day(-5) })).messages).toEqual({
      reviewed: 0, sent: 1, not_sent: 0, customers: 1, cases_without: 1,
    });
    // A message without an application belongs to no DISCOM.
    expect((await report(client, { p_utility: "DGVCL" })).messages).toEqual({
      reviewed: 1, sent: 0, not_sent: 1, customers: 0, cases_without: 1,
    });
  });

  it("call an application blocked when monitoring does", async () => {
    const { client } = c.members.owner;
    const blocked = await records(client, "blocked");
    const states = must(await client.from("application_list").select("id").eq("attention_state", "blocked"));
    expect(blocked.map((row) => row.record_id)).toEqual(states.map((row) => row.id));
    expect(blocked).toHaveLength(1);
    expect((await report(client)).current.blocked).toBe(1);
  });
});

describe("site photos", () => {
  it("are missing, rejected or waiting, each once", async () => {
    const { site_evidence, documents } = await report(d.members.owner.client);
    expect(site_evidence).toEqual({ missing: 2, rejected: 1, waiting: 1 });
    expect(documents.mismatched).toBe(2);
  });
});

describe("the records behind each figure", () => {
  /** Every figure of the page with the value the report gives it. */
  function expected(r: Awaited<ReturnType<typeof report>>): Partial<Record<FigureName, number>> {
    const { current, documents: d, tasks: t, field: f, visits: v, site_evidence: e, period: p, messages: m } = r;
    return {
      active: current.active, needs_attention: current.needs_attention, blocked: current.blocked,
      no_recent_progress: current.no_recent_progress, awaiting_documents: current.awaiting_documents,
      awaiting_official_update: current.awaiting_official_update, cases_without_message: m.cases_without,
      open: r.stages.reduce((sum, stage) => sum + stage.open_count, 0),
      on_hold: r.stages.reduce((sum, stage) => sum + stage.on_hold_count, 0),
      document_problems: d.applications_with_problems, documents_waiting: d.waiting, documents_verified: d.verified,
      documents_mismatched: d.mismatched, documents_rejected: d.rejected, documents_to_replace: d.need_replacement,
      tasks_unfinished: t.unfinished, tasks_blocked: t.blocked, tasks_overdue: t.overdue, tasks_undated: t.undated,
      tasks_due_soon: r.workload.reduce((sum, person) => sum + person.due_soon, 0),
      field_unfinished: f.unfinished, field_overdue: f.overdue, field_blocked: f.blocked,
      visits_today: v.today, visits_next_week: v.next_week, visits_later: v.later, visits_passed: v.passed,
      visits_unplanned: v.unplanned, work_to_check: v.to_check,
      photos_missing: e.missing, photos_rejected: e.rejected, photos_waiting: e.waiting,
      completed: p.completed, completed_without_date: p.completed_without_date,
      period_verified: p.documents_verified, period_rejected: p.documents_rejected,
      tasks_finished: p.tasks_finished, field_finished: p.field_tasks_finished,
      review_time: p.review_wait.count, task_time: p.task_time.count, task_time_invalid: p.tasks_without_valid_time,
      messages_reviewed: m.reviewed, messages_sent: m.sent, messages_not_sent: m.not_sent, customers_messaged: m.customers,
    };
  }

  it("are as many as the figure says, for every figure and filter", async () => {
    const cases: [Company, Partial<Args>][] = [
      [a, {}], [b, {}], [c, {}], [d, {}], [blank, {}],
      [a, { p_status: "on_hold" }], [a, { p_utility: "DGVCL" }], [a, { p_person: a.members.coordinator.id }],
      [a, { p_from: day(-35), p_to: day(-9) }], [b, { p_from: day(-26), p_to: day(-24) }],
      [c, { p_person: c.members.field.id }], [c, { p_utility: "DGVCL", p_status: "open" }], [c, { p_from: day(-5), p_to: day(-3) }],
    ];
    const seen = new Set<string>();
    for (const [company, args] of cases) {
      const { client } = company.members.owner;
      const figures = expected(await report(client, args));
      for (const [figure, value] of Object.entries(figures) as [FigureName, number][]) {
        const rows = await records(client, figure, args);
        expect(rows.length, `${figure} ${JSON.stringify(args)}`).toBe(value);
        expect(rows[0]?.total ?? 0).toBe(value);
        expect(new Set(rows.map((row) => `${row.record_id} ${row.title}`)).size, figure).toBe(value);
        if (value > 0) seen.add(figure);
      }
      // "added" and "stage_time" are checked below.
      expect(Object.keys(FIGURES).filter((name) => !(name in figures)).sort()).toEqual(["added", "stage_time"]);
    }
    // Zero equals zero proves little, so every figure must have had records at least once.
    expect(Object.keys(FIGURES).filter((name) => !seen.has(name)).sort()).toEqual(["added", "stage_time"]);
  }, 60_000);

  it("match the stages, the people and the weeks", async () => {
    const { client } = a.members.owner;
    const { stages: rows, workload, period, weeks } = await report(client);
    for (const row of rows) {
      const p_stage = row.stage_code;
      expect(await records(client, "open", { p_stage })).toHaveLength(row.open_count);
      expect(await records(client, "on_hold", { p_stage })).toHaveLength(row.on_hold_count);
      expect(await records(client, "needs_attention", { p_stage })).toHaveLength(row.attention_count);
    }
    for (const person of workload) {
      const who = person.id ? { p_person: person.id } : { p_unassigned: true };
      expect(await records(client, "tasks_unfinished", who)).toHaveLength(person.unfinished);
      expect(await records(client, "tasks_overdue", who)).toHaveLength(person.overdue);
      if (person.id) expect(await records(client, "active", who)).toHaveLength(person.applications);
    }
    for (const stage of period.stages) {
      const times = await records(client, "stage_time", { p_stage: stage.stage_code });
      expect(times).toHaveLength(stage.time.count);
      expect(Math.max(...times.map((row) => row.days ?? 0))).toBe(stage.time.longest);
    }
    for (const week of weeks) {
      const only = { p_from: week.starts_on, p_to: addDays(week.starts_on, 6) };
      expect(await records(client, "added", only)).toHaveLength(week.added);
      expect(await records(client, "completed", only)).toHaveLength(week.completed);
    }
    expect(weeks.some((week) => week.added > 0)).toBe(true);
  }, 30_000);

  it("come in pages that keep the total", async () => {
    const { client } = a.members.owner;
    const all = await records(client, "tasks_unfinished");
    const page = await records(client, "tasks_unfinished", { p_limit: 2, p_offset: 2 });
    expect(page.map((row) => row.record_id)).toEqual(all.slice(2, 4).map((row) => row.record_id));
    expect(page[0].total).toBe(all.length);
  });

  it("are refused to every role but an owner, and an owner sees only their own company", async () => {
    const args = { p_figure: "active", p_from: day(-5), p_to: today };
    for (const role of ["office_admin", "coordinator", "field"] as const) {
      expect((await a.members[role].client.rpc("analytics_records", args)).error?.code, role).toBe("42501");
    }
    const visitor = createClient<Database>(url, publishableKey, options);
    expect((await visitor.rpc("analytics_records", args)).error?.code).toBe("42501");
    expect(await records(blank.members.owner.client, "tasks_unfinished", { p_person: a.members.field.id })).toEqual([]);
    const names = new Set((await records(b.members.owner.client, "active")).map((row) => row.customer_name));
    expect(names).toEqual(new Set(["metric-b customer"]));
  });

  it("refuse an unknown figure and an impossible page", async () => {
    const { client } = a.members.owner;
    const base = { p_figure: "active", p_from: day(-5), p_to: today };
    for (const args of [{ p_figure: "nonsense" }, { p_figure: "stage_time" }, { p_limit: 0 }, { p_limit: 5000 }, { p_offset: -1 }, { p_from: day(1) }]) {
      expect((await client.rpc("analytics_records", { ...base, ...args })).error?.code, JSON.stringify(args)).toBe("22023");
    }
  });
});

describe("current figures", () => {
  it("count each case once, whatever number of problems it has", async () => {
    const { applications, current, stages: rows } = await report(a.members.owner.client);
    expect(applications).toEqual({ total: 7, open: 2, on_hold: 1, completed: 2, withdrawn: 2, closed_by_authority: 0 });
    const { total, ...parts } = applications;
    expect(Object.values(parts).reduce((sum, value) => sum + value, 0)).toBe(total);
    expect(current).toEqual({
      active: 3, needs_attention: 1, blocked: 1, no_recent_progress: 1, awaiting_documents: 1, awaiting_official_update: 1,
    });
    expect(rows.reduce((sum, row) => sum + row.open_count + row.on_hold_count, 0)).toBe(current.active);
    expect(rows[0]).toMatchObject({
      stage_code: "onboarded", open_count: 1, on_hold_count: 1, next_actor: "installer",
      waiting: { count: 1, average: 20, longest: 20 },
    });
    expect(rows[1]).toMatchObject({ stage_code: "documents_ready", waiting: { count: 1, longest: 26 } });
  });

  it("leave closed cases out of the document work, and count a problem case once", async () => {
    const { documents } = await report(a.members.owner.client);
    expect(documents).toMatchObject({
      waiting: 1, verified: 4, mismatched: 0, rejected: 3, need_replacement: 1, applications_with_problems: 1,
    });
    expect(documents.oldest_waiting_days).toBeGreaterThan(3);
    expect(documents.oldest_waiting_days).toBeLessThan(5);
  });

  it("treat due today as not overdue, and undated work as neither", async () => {
    const { tasks, field } = await report(a.members.owner.client);
    // Includes the document task that each of the four live applications gets when it is added.
    expect(tasks).toEqual({ unfinished: 9, to_do: 7, in_progress: 1, blocked: 1, overdue: 1, undated: 1 });
    expect(field).toEqual({ unfinished: 2, to_do: 1, in_progress: 0, blocked: 1, overdue: 1, due_soon: 1 });
  });

  it("add up to the same work per person, with unassigned work shown", async () => {
    const { workload, tasks, current } = await report(a.members.owner.client);
    const sum = (key: "unfinished" | "blocked" | "overdue" | "applications") =>
      workload.reduce((total, person) => total + person[key], 0);
    expect([sum("unfinished"), sum("blocked"), sum("overdue")]).toEqual([tasks.unfinished, tasks.blocked, tasks.overdue]);
    expect(sum("applications")).toBe(current.active);
    expect(workload.find((person) => person.id === null)).toMatchObject({ unfinished: 2 });
    expect(workload.find((person) => person.id === a.members.coordinator.id)).toMatchObject({ unfinished: 1, due_soon: 1, applications: 1 });
  });

  it("match the counts any office page reads from the same views", async () => {
    const { client } = a.members.coordinator;
    const exact = { count: "exact", head: true } as const;
    const { current, documents, tasks } = await report(a.members.owner.client);
    const attention = await client.from("metric_applications").select("id", exact).is("needs_attention", true);
    const waiting = await client.from("metric_documents").select("id", exact).is("is_current", true).eq("status", "pending_review");
    const overdue = await client.from("metric_tasks").select("id", exact).is("is_overdue", true);
    expect([attention.count, waiting.count, overdue.count]).toEqual([current.needs_attention, documents.waiting, tasks.overdue]);
  });
});

describe("figures for a period", () => {
  it("count a case that was completed twice once, at its latest completion", async () => {
    const { client } = a.members.owner;
    expect((await report(client)).period).toMatchObject({ completed: 1, completed_without_date: 1 });
    expect((await report(client, { p_from: day(-35), p_to: day(-25) })).period.completed).toBe(0);
  });

  it("measure stage time only from normal steps", async () => {
    const { period } = await report(a.members.owner.client);
    // Case 2 took 4 days and case 4 took 5. The caught-up and moved-back cases are left out.
    expect(period.stages.map((row) => [row.stage_code, row.time.count, row.time.average, row.time.longest])).toEqual([
      ["onboarded", 2, 4.5, 5],
      ["documents_ready", 1, 5, 5],
    ]);
  });

  it("count finished tasks, but give no time where the dates are impossible", async () => {
    const { period } = await report(a.members.owner.client);
    expect(period).toMatchObject({ tasks_finished: 2, field_tasks_finished: 1, tasks_without_valid_time: 1 });
    expect(period.task_time).toMatchObject({ count: 1, average: 2 });
  });

  it("count a document reviewed twice once, by its last decision, and time only the first", async () => {
    const id = await addCase(b, [["onboarded", 30]]);
    const document = await addDocument(b, id, "bank_proof", { status: "verified", uploaded_at: at(-29) });
    await addAudit(b, id, "documents", document, "rejected", at(-25));
    await addAudit(b, id, "documents", document, "verified", at(-22));
    const { client } = b.members.owner;
    expect((await report(client)).period).toMatchObject({
      documents_verified: 1, documents_rejected: 0, review_wait: { count: 1, average: 4 },
    });
    expect((await report(client, { p_from: day(-26), p_to: day(-24) })).period).toMatchObject({
      documents_verified: 0, documents_rejected: 1,
    });
    expect((await report(client, { p_from: day(-23) })).period.review_wait.count).toBe(0);
  });

  it("start and end days at midnight in India", async () => {
    const id = await addCase(b, [["onboarded", 15]]);
    for (const [ago, time] of [[7, "23:59:59"], [6, "00:00:00"], [5, "23:59:59"], [4, "00:00:00"]] as const) {
      await addTask(b, id, {
        status: "done", completed_by: b.members.owner.id, created_at: at(-15), completed_at: at(-ago, time),
      });
    }
    const between = async (from: number, to: number) =>
      (await report(b.members.owner.client, { p_from: day(from), p_to: day(to) })).period.tasks_finished;
    expect([await between(-6, -5), await between(-7, -7), await between(-4, -4)]).toEqual([2, 1, 1]);
  });

  it("show whole weeks from the first record, and count each case in one week", async () => {
    const { weeks } = await report(a.members.owner.client, { p_from: day(-300) });
    expect(weeks.length).toBeGreaterThan(5);
    for (const [index, week] of weeks.entries()) {
      expect(new Date(`${week.starts_on}T00:00:00Z`).getUTCDay()).toBe(1);
      expect(week.starts_on >= day(-59)).toBe(true);
      expect(addDays(week.starts_on, 6) < today).toBe(true);
      if (index) expect(week.starts_on).toBe(addDays(weeks[index - 1].starts_on, 7));
    }
    expect(weeks.reduce((sum, week) => sum + week.completed, 0)).toBeLessThanOrEqual(1);
  });
});

describe("a verified document that stops matching", () => {
  it("leaves the verified count, and the case is no longer ready for an official update", async () => {
    const id = await addCase(b, [["onboarded", 12], ["documents_ready", 11]]);
    const documents = await Promise.all(
      ["electricity_bill", "identity_proof", "bank_proof"].map((type) => addDocument(b, id, type, { status: "verified" })),
    );
    const { client } = b.members.owner;
    const before = await report(client);
    ok(
      await admin.from("findings").insert({
        org_id: b.orgId, application_id: id, document_id: documents[0], source: "model", code: "late", severity: "blocker", message: "Name differs",
      }),
    );
    const after = await report(client);
    expect(after.documents.mismatched).toBe(before.documents.mismatched + 1);
    expect(after.documents.verified).toBe(before.documents.verified - 1);
    expect(after.current.awaiting_official_update).toBe(before.current.awaiting_official_update - 1);
  });
});

describe("filters", () => {
  it("apply a status to current figures only", async () => {
    const all = await report(a.members.owner.client);
    const held = await report(a.members.owner.client, { p_status: "on_hold" });
    expect(held.current).toMatchObject({ active: 1, needs_attention: 0 });
    expect(held.tasks.unfinished).toBe(1); // its automatic document task
    expect([held.applications, held.period]).toEqual([all.applications, all.period]);
  });

  it("use the responsible person for cases and the assignee for tasks", async () => {
    const mine = await report(a.members.owner.client, { p_person: a.members.coordinator.id });
    expect(mine.current.active).toBe(1);
    expect(mine.tasks.unfinished).toBe(1);
    expect(mine.workload.map((person) => person.id)).toEqual([a.members.coordinator.id]);
  });

  it("filter everything by DISCOM", async () => {
    const other = await report(a.members.owner.client, { p_utility: "DGVCL" });
    expect(other.applications.total).toBe(1);
    expect(other.tasks.unfinished).toBe(0);
    expect(other.documents.verified).toBe(4);
  });

  it("refuse impossible values", async () => {
    const refused: Partial<Args>[] = [
      { p_from: today, p_to: day(-1) }, { p_to: day(1) }, { p_from: day(-367) },
      { p_status: "completed" }, { p_utility: "NOPE" }, { p_person: b.members.owner.id },
    ];
    for (const args of refused) {
      const { error } = await a.members.owner.client.rpc("management_analytics", { p_from: day(-5), p_to: today, ...args });
      expect(error?.code, JSON.stringify(args)).toBe("22023");
    }
  });
});

describe("access and empty companies", () => {
  it("returns only zeros and missing durations for a new company, whatever others hold", async () => {
    const empty = await report(blank.members.owner.client);
    expect(empty.applications.total + empty.tasks.unfinished + empty.documents.verified).toBe(0);
    expect(empty.period.review_wait).toEqual({ count: 0, average: null, median: null, longest: null });
    expect([empty.stages, empty.weeks, empty.period.stages]).toEqual([[], [], []]);
    expect(empty.workload.map((person) => person.id)).toEqual([blank.members.owner.id]);
  });

  it("shows each metric view only the caller's company, and technicians no cases", async () => {
    for (const view of [
      "metric_applications", "metric_requirements", "metric_documents", "metric_document_decisions", "metric_tasks", "metric_stage_visits",
    ] as const) {
      const rows = must(await a.members.owner.client.from(view).select("org_id"));
      expect(rows.length, view).toBeGreaterThan(0);
      expect(new Set(rows.map((row) => row.org_id)), view).toEqual(new Set([a.orgId]));
      expect(must(await a.members.field.client.from(view).select("org_id")), view).toEqual([]);
    }
  });

  it("is refused to every role but an owner, to a disabled owner and to visitors", async () => {
    const args = { p_from: day(-5), p_to: today };
    for (const role of ["office_admin", "coordinator", "field"] as const) {
      expect((await a.members[role].client.rpc("management_analytics", args)).error?.code, role).toBe("42501");
    }
    const visitor = createClient<Database>(url, publishableKey, options);
    expect((await visitor.rpc("management_analytics", args)).error?.code).toBe("42501");

    const closed = await createCompany("metric-closed", ["owner"]);
    // The database keeps one active owner, so a second one is needed first.
    const { data } = await admin.auth.admin.createUser({ email: `second-${run}@test.local`, password: "local-test-password", email_confirm: true });
    ok(await admin.from("profiles").insert({ id: data.user!.id, org_id: closed.orgId, full_name: "Second owner", email: "s@test.local", role: "owner" }));
    ok(await admin.from("profiles").update({ is_active: false }).eq("id", closed.members.owner.id));
    expect((await closed.members.owner.client.rpc("management_analytics", args)).error?.code).toBe("42501");
  });

  it("returns no customer details", async () => {
    const { data } = await a.members.owner.client.rpc("management_analytics", { p_from: day(-60), p_to: today });
    const text = JSON.stringify(data);
    for (const secret of ["metric-a customer", "9876543210", "1 Test Road", `${run}-1`]) expect(text).not.toContain(secret);
  });
});
