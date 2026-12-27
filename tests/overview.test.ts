/** The overview's figures, checked with real sessions against known rows in the local Supabase stack. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { addDays, todayInIndia } from "@/lib/format";
import type { Database } from "@/lib/supabase/database.types";
import type { StaffRole } from "@/modules/identity/roles";
import { listCustomersToUpdate, nextUpdate, updateCandidates } from "@/modules/overview/customer-updates";
import {
  getOverviewCounts,
  getPipeline,
  listApplicationsNeedingAction,
  listDeadlineAlerts,
  listOldestReviews,
  listOverdueTasks,
  listRecentlyUpdated,
  listUpcomingTasks,
} from "@/modules/overview/queries";
import { summarise, viewFor } from "@/modules/overview/scope";

type Client = SupabaseClient<Database>;
type Person = "owner" | "coordinator" | "field" | "outsider";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("Overview tests only run against a local Supabase.");
}
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin: Client = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY ?? "", options);
const run = randomUUID().slice(0, 8);
const today = todayInIndia();
const everyone = { memberId: null };
const people = {} as Record<Person, { id: string; client: Client }>;
const cases = {} as Record<"blocked" | "onHold" | "ownersCase", string>;
let orgId: string;

function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  if (result.data == null) throw new Error("Expected data");
  return result.data;
}

async function addPerson(key: Person, org: string, role: StaffRole) {
  const email = `overview-${key}-${run}@test.local`;
  const password = "local-test-password";
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;
  const profile = await admin.from("profiles").insert({ id, org_id: org, full_name: `Overview ${key}`, email, role });
  if (profile.error) throw profile.error;
  const client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
  const session = await client.auth.signInWithPassword({ email, password });
  if (session.error) throw session.error;
  people[key] = { id, client };
}

let connection = 20_000_000_000;
async function addCase(customerId: string, ownerId: string) {
  return must(
    await people.owner.client.rpc("create_application", {
      p_customer_id: customerId,
      p_scheme_code: "PMSG",
      p_utility_code: "MGVCL",
      p_consumer_number: String(connection++),
      p_site_address: "1 Test Road",
      p_site_city: "Anand",
      p_site_pincode: "388001",
      p_capacity_kwp: 3,
      p_financing: "self",
      p_owner_id: ownerId,
    }),
  );
}

beforeAll(async () => {
  const orgs = must(
    await admin
      .from("organisations")
      .insert([{ name: `Overview ${run}` }, { name: `Empty ${run}` }])
      .select("id"),
  );
  orgId = orgs[0].id;
  await Promise.all([
    addPerson("owner", orgId, "owner"),
    addPerson("coordinator", orgId, "coordinator"),
    addPerson("field", orgId, "field"),
    addPerson("outsider", orgs[1].id, "owner"),
  ]);
  const customerId = must(
    await people.owner.client.rpc("save_customer", {
      p_full_name: "Overview Customer",
      p_phone: "9876500000",
      p_email: "",
    }),
  );
  cases.blocked = await addCase(customerId, people.coordinator.id);
  cases.onHold = await addCase(customerId, people.coordinator.id);
  cases.ownersCase = await addCase(customerId, people.owner.id);

  const task = (
    title: string,
    due_on: string | null,
    assignee: Person,
    status: "open" | "blocked" | "done" = "open",
  ) => ({
    org_id: orgId,
    application_id: assignee === "owner" ? cases.ownersCase : cases.blocked,
    title,
    due_on,
    status,
    assignee_id: people[assignee].id,
    progress_note: status === "blocked" ? "Gate locked" : null,
    completed_at: status === "done" ? new Date().toISOString() : null,
    completed_by: status === "done" ? people[assignee].id : null,
  });
  const tasks = await admin
    .from("tasks")
    .insert([
      task("Yesterday", addDays(today, -1), "coordinator"),
      task("Today", today, "coordinator"),
      task("In seven days", addDays(today, 7), "owner"),
      task("In eight days", addDays(today, 8), "owner"),
      task("Undated and blocked", null, "coordinator", "blocked"),
      task("Finished late", addDays(today, -3), "owner", "done"),
    ]);
  if (tasks.error) throw new Error(tasks.error.message);

  const document = (applicationId: string, status: "pending_review" | "rejected", uploaded_at: string) => ({
    org_id: orgId,
    application_id: applicationId,
    document_type: "bank_proof",
    storage_path: `${orgId}/${randomUUID()}.pdf`,
    original_name: "synthetic.pdf",
    mime_type: "application/pdf",
    size_bytes: 10,
    sha256: randomUUID().replaceAll("-", "").repeat(2),
    status,
    uploaded_by: people.owner.id,
    uploaded_at,
    reviewed_by: status === "rejected" ? people.owner.id : null,
    reviewed_at: status === "rejected" ? new Date().toISOString() : null,
    rejection_reason: status === "rejected" ? "Blurred" : null,
  });
  const documents = await admin
    .from("documents")
    .insert([
      document(cases.ownersCase, "pending_review", "2026-12-20T10:00:00Z"),
      document(cases.blocked, "pending_review", "2026-12-19T10:00:00Z"),
      document(cases.onHold, "rejected", "2026-12-18T10:00:00Z"),
    ]);
  if (documents.error) throw new Error(documents.error.message);

  const hold = await people.owner.client.rpc("set_application_status", {
    p_id: cases.onHold,
    p_status: "on_hold",
    p_reason: "Customer travelling",
  });
  if (hold.error) throw new Error(hold.error.message);
}, 60_000);

describe("figures", () => {
  it("count the whole company", async () => {
    const counts = await getOverviewCounts(people.owner.client, everyone);
    expect(counts).toMatchObject({ activeApplications: 3, pendingReviews: 2, overdueTasks: 1 });
    // The number and the list below it must agree. An application on hold asks for nothing.
    const queue = await listApplicationsNeedingAction(people.owner.client, everyone);
    expect(queue).toHaveLength(counts.needAttention);
    expect(queue.map((item) => item.id)).not.toContain(cases.onHold);
  });

  it("leave out documents of a closed application, like the Analytics page", async () => {
    const { client, id } = people.owner;
    const close = (p_status: "withdrawn" | "open", p_reason: string) =>
      client.rpc("set_application_status", { p_id: cases.onHold, p_status, p_reason });
    const waiting = must(
      await admin.from("documents").select("id").eq("application_id", cases.onHold).eq("status", "rejected").single(),
    );
    const mark = (status: "pending_review" | "rejected") =>
      admin
        .from("documents")
        .update(
          status === "rejected"
            ? { status, rejection_reason: "Blurred", reviewed_by: id, reviewed_at: new Date().toISOString() }
            : { status, rejection_reason: null, reviewed_by: null, reviewed_at: null },
        )
        .eq("id", waiting.id);
    expect((await mark("pending_review")).error).toBeNull();
    expect((await getOverviewCounts(client, everyone)).pendingReviews).toBe(3);
    expect((await close("withdrawn", "Customer withdrew")).error).toBeNull();
    expect((await getOverviewCounts(client, everyone)).pendingReviews).toBe(2);
    expect(await listOldestReviews(client, everyone)).toHaveLength(2);
    expect((await close("open", "Customer is back")).error).toBeNull();
    expect((await mark("rejected")).error).toBeNull();
    expect(
      (await client.rpc("set_application_status", { p_id: cases.onHold, p_status: "on_hold", p_reason: "Away" })).error,
    ).toBeNull();
  });

  it("limit one person to their own applications and tasks", async () => {
    const { client, id } = people.coordinator;
    expect(await getOverviewCounts(client, { memberId: id })).toMatchObject({
      activeApplications: 2,
      needAttention: 1,
      pendingReviews: 1,
      overdueTasks: 1,
    });
    expect(await getOverviewCounts(client, { memberId: people.owner.id })).toMatchObject({
      activeApplications: 1,
      overdueTasks: 0,
    });
    expect((await listOldestReviews(client, { memberId: id })).map((item) => item.applicationId)).toEqual([
      cases.blocked,
    ]);
  });

  it("are all zero for another installer", async () => {
    const { client } = people.outsider;
    expect(await getOverviewCounts(client, everyone)).toEqual({
      activeApplications: 0,
      needAttention: 0,
      pendingReviews: 0,
      overdueTasks: 0,
    });
    // Asking for someone else's work by id does not get around it.
    expect(await listApplicationsNeedingAction(client, { memberId: people.coordinator.id })).toEqual([]);
    expect(await listUpcomingTasks(client, everyone)).toEqual({ total: 0, tasks: [] });
    expect(await listOldestReviews(client, everyone)).toEqual([]);
    expect((await getPipeline(client, everyone)).every((stage) => stage.onTrack + stage.needAttention === 0)).toBe(
      true,
    );
  });
});

describe("lists", () => {
  it("put the blocked task first, with its next step and responsible person", async () => {
    const [first] = await listApplicationsNeedingAction(people.owner.client, everyone);
    expect(first).toMatchObject({
      id: cases.blocked,
      priority: "urgent",
      nextStep: "Resolve what is blocking the task",
      responsible: "Overview coordinator",
    });
  });

  it("show tasks due from today to the seventh day, and no others", async () => {
    const all = await listUpcomingTasks(people.owner.client, everyone);
    // Tasks the system creates for missing or rejected documents fall inside the week too.
    const automatic = /^(Collect the documents needed next|Replace the rejected )/;
    const byHand = (tasks: typeof all.tasks) =>
      tasks.map((task) => task.title).filter((title) => !automatic.test(title));
    expect(byHand(all.tasks)).toEqual(["Today", "In seven days"]);
    expect(all.total).toBe(5);
    const own = await listUpcomingTasks(people.coordinator.client, { memberId: people.coordinator.id });
    expect(byHand(own.tasks)).toEqual(["Today"]);
  });

  it("show a planned visit without a due date, and the earlier of two dates", async () => {
    const { id } = people.owner;
    const visit = (title: string, visit_on: string, due_on: string | null) => ({
      org_id: orgId, application_id: cases.ownersCase, title, assignee_id: id, due_on,
      visit_on, visit_from: "10:00", visit_to: "12:00",
    });
    const added = await admin.from("tasks").insert([
      visit("Visit only", addDays(today, 1), null),
      visit("Visit before due date", addDays(today, 2), addDays(today, 5)),
      visit("Late, visit still ahead", addDays(today, 3), addDays(today, -1)),
      visit("Visit after the week", addDays(today, 8), null),
    ]);
    expect(added.error).toBeNull();
    const { tasks, total } = await listUpcomingTasks(people.owner.client, { memberId: id });
    const planned = tasks.filter((task) => task.visit);
    expect(planned.map((task) => [task.title, task.on])).toEqual([
      ["Visit only", addDays(today, 1)],
      ["Visit before due date", addDays(today, 2)],
      ["Late, visit still ahead", addDays(today, 3)],
    ]);
    expect(planned[0].visit).toEqual({ hours: "10:00 to 12:00" });
    expect(tasks.map((task) => task.title)).not.toContain("Visit after the week");
    expect(total).toBe(tasks.length);
    // The list is in date order, whichever kind of date a row shows.
    expect(tasks.map((task) => task.on)).toEqual(tasks.map((task) => task.on).sort());
  });

  it("show the oldest document first", async () => {
    const reviews = await listOldestReviews(people.owner.client, everyone);
    expect(reviews.map((item) => item.applicationId)).toEqual([cases.blocked, cases.ownersCase]);
  });

  it("place every active application at one stage", async () => {
    const total = (stages: Awaited<ReturnType<typeof getPipeline>>) =>
      stages.reduce((sum, stage) => sum + stage.onTrack + stage.needAttention, 0);
    expect(total(await getPipeline(people.owner.client, everyone))).toBe(3);
    expect(total(await getPipeline(people.owner.client, { memberId: people.owner.id }))).toBe(1);
  });

  it("give a technician no company figures", async () => {
    const { client } = people.field;
    expect(await getOverviewCounts(client, everyone)).toMatchObject({
      activeApplications: 0,
      needAttention: 0,
      pendingReviews: 0,
    });
    expect(await listApplicationsNeedingAction(client, everyone)).toEqual([]);
  });
});

describe("customers to update", () => {
  const ids = async (person: Person, memberId: string | null = null) =>
    (await listCustomersToUpdate(people[person].client, { memberId })).updates.map((item) => item.applicationId);

  it("lists open applications with something to ask, for each office role", async () => {
    expect((await ids("owner")).sort()).toEqual([cases.blocked, cases.ownersCase].sort());
    expect((await ids("coordinator")).sort()).toEqual([cases.blocked, cases.ownersCase].sort());
    expect(await ids("owner", people.coordinator.id)).toEqual([cases.blocked]);
  });

  it("shows nothing to a technician or another installer", async () => {
    for (const person of ["field", "outsider"] as const) {
      expect(await listCustomersToUpdate(people[person].client, everyone)).toEqual({ updates: [], unconfirmed: 0 });
    }
  });

  it("offers a reviewed message, and drops the customer once it is recorded as sent", async () => {
    const { client } = people.owner;
    const find = async () =>
      (await listCustomersToUpdate(client, everyone)).updates.find((item) => item.applicationId === cases.ownersCase);
    const before = await find();
    expect(before).toMatchObject({ category: "document_request", messageId: null });
    const customer = must(await admin.from("applications").select("customer_id").eq("id", cases.ownersCase).single());
    const messageId = must(
      await client.rpc("save_reviewed_message", {
        p_customer_id: customer.customer_id,
        p_application_id: cases.ownersCase,
        p_category: "document_request",
        p_language: "en",
        p_template_version: "test",
        p_body: "Please send us the documents that are still missing.",
      }),
    );
    expect(await find()).toMatchObject({ messageId });
    const sent = await client.rpc("record_message_event", {
      p_message_id: messageId,
      p_kind: "recorded_sent",
      p_channel: "phone",
      p_sent_on: today,
    });
    expect(sent.error).toBeNull();
    expect(await find()).toBeUndefined();
  });

  const facts = {
    reference: "SF-0001",
    status: "open",
    stage: { label: "Vendor selected", reachedOn: "2026-12-22", hasEvidence: true, isOfficial: true },
    next: null,
    installed: null,
    readyToInstall: false,
    documentsMissing: [],
    documentsToReplace: [],
    documentsInReview: [],
    documentsInConflict: [],
  } satisfies Parameters<typeof updateCandidates>[0]["facts"];
  const input = {
    facts,
    isFirstStage: false,
    stageRecordedAt: "2026-12-22T10:00:00Z",
    createdAt: "2026-12-01T10:00:00Z",
    rejectedAt: null,
  };

  it("holds back an official stage without evidence", () => {
    expect(updateCandidates(input)).toMatchObject({ candidates: [{ category: "progress_update" }], unconfirmed: false });
    const unproven = { ...facts, stage: { ...facts.stage, hasEvidence: false } };
    expect(updateCandidates({ ...input, facts: unproven })).toEqual({ candidates: [], unconfirmed: true });
    const conflict = { ...facts, documentsInConflict: ["Electricity bill"] };
    expect(updateCandidates({ ...input, facts: conflict })).toEqual({ candidates: [], unconfirmed: true });
    expect(updateCandidates({ ...input, isFirstStage: true }).candidates).toEqual([]);
  });

  it("counts only a message about the same news, sent after it happened", () => {
    const { candidates } = updateCandidates(input);
    const message = {
      id: "m",
      category: "progress_update" as const,
      status: "recorded_sent",
      reviewedAt: "2026-12-23T10:00:00Z",
      caseChangedSince: false,
    };
    expect(nextUpdate(candidates, [message])).toBeNull();
    expect(nextUpdate(candidates, [{ ...message, reviewedAt: "2026-12-21T10:00:00Z" }])).toMatchObject({ messageId: null });
    expect(nextUpdate(candidates, [{ ...message, category: "general_follow_up" }])).toMatchObject({ messageId: null });
    expect(nextUpdate(candidates, [{ ...message, status: "copied" }])).toMatchObject({ messageId: "m" });
    // The case changed after the text was written, so it has to be written again.
    expect(nextUpdate(candidates, [{ ...message, status: "copied", caseChangedSince: true }])).toMatchObject({
      messageId: null,
    });
  });
});

describe("late work, limits and recent changes", () => {
  it("lists overdue tasks like the figure above them", async () => {
    const { client } = people.owner;
    const overdue = await listOverdueTasks(client, everyone);
    expect(overdue).toHaveLength((await getOverviewCounts(client, everyone)).overdueTasks);
    expect(overdue.map((task) => task.title)).toContain("Yesterday");
    expect(overdue.map((task) => task.title)).not.toContain("Finished late");
  });

  it("lists each application once, the last changed first", async () => {
    const recent = await listRecentlyUpdated(people.owner.client, everyone);
    expect(recent.map((item) => item.id).sort()).toEqual(Object.values(cases).sort());
    expect(recent.map((item) => Date.parse(item.at))).toEqual(
      recent.map((item) => Date.parse(item.at)).sort((a, b) => b - a),
    );
    expect(await listRecentlyUpdated(people.owner.client, { memberId: people.owner.id })).toHaveLength(1);
  });

  it("raises an official limit when it is near, and not to a technician or another installer", async () => {
    const { client, id } = people.owner;
    expect(await listDeadlineAlerts(client, everyone)).toEqual([]);
    const stage = must(await admin.from("scheme_stages").select("id").eq("code", "applied").single());
    must(
      await admin
        .from("stage_events")
        .insert({
          org_id: orgId,
          application_id: cases.ownersCase,
          kind: "import",
          to_stage_id: stage.id,
          occurred_on: addDays(today, -10),
          source: "portal_screenshot",
          note: "Synthetic entry",
          recorded_by: id,
        })
        .select("id"),
    );
    must(
      await admin.from("applications").update({ current_stage_id: stage.id }).eq("id", cases.ownersCase).select("id"),
    );
    const [alert] = await listDeadlineAlerts(client, everyone);
    expect(alert).toMatchObject({ applicationId: cases.ownersCase, customerName: "Overview Customer" });
    expect(alert.daysLeft).toBeLessThanOrEqual(5);
    expect(await listDeadlineAlerts(client, { memberId: id })).toHaveLength(1);
    expect(await listDeadlineAlerts(client, { memberId: people.coordinator.id })).toEqual([]);
    for (const person of ["field", "outsider"] as const) {
      expect(await listDeadlineAlerts(people[person].client, everyone)).toEqual([]);
      expect(await listOverdueTasks(people[person].client, everyone)).toEqual([]);
      expect(await listRecentlyUpdated(people[person].client, everyone)).toEqual([]);
    }
  });
});

describe("wording", () => {
  it("starts coordinators on their own work and lets everyone switch", () => {
    expect(viewFor("coordinator", "")).toBe("mine");
    expect(viewFor("owner", "")).toBe("company");
    expect(viewFor("office_admin", "anything")).toBe("company");
    expect(viewFor("coordinator", "company")).toBe("company");
  });

  it("says one, several and none correctly", () => {
    expect(summarise({ activeApplications: 0, needAttention: 0, overdueTasks: 0 })).toBe("No active applications.");
    expect(summarise({ activeApplications: 4, needAttention: 0, overdueTasks: 1 })).toBe(
      "No application needs attention and 1 task is overdue.",
    );
    expect(summarise({ activeApplications: 4, needAttention: 2, overdueTasks: 0 })).toBe(
      "2 applications need attention and no task is overdue.",
    );
  });
});
