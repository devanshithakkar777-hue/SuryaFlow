/** What the copilot can read, checked with real sessions against the local Supabase stack. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { answerQuestion } from "@/modules/copilot/answer";
import type { TextModel } from "@/modules/copilot/model";
import type { CopilotRequest } from "@/modules/copilot/schemas";
import type { StaffRole } from "@/modules/identity/roles";

type Client = SupabaseClient<Database>;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("Copilot access tests only run against a local Supabase.");
}
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin: Client = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY ?? "", options);
const run = randomUUID().slice(0, 8);
const NOW = new Date("2026-12-27T06:00:00Z");

function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  if (result.data == null) throw new Error("Expected data");
  return result.data;
}

const noModel: TextModel = {
  provider: "none",
  model: "none",
  async complete() {
    throw new Error("offline");
  },
};

type Person = { id: string; role: StaffRole; client: Client };
type Installer = { orgId: string; people: Record<string, Person>; customerId: string; applicationId: string; reference: number };

async function addPerson(orgId: string, label: string, role: StaffRole): Promise<Person> {
  const email = `copilot-${label}-${run}@test.local`;
  const password = "local-test-password";
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;
  must(await admin.from("profiles").insert({ id, org_id: orgId, full_name: `Person ${label}`, email, role }).select("id"));
  const client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", options);
  const session = await client.auth.signInWithPassword({ email, password });
  if (session.error) throw session.error;
  return { id, role, client };
}

async function addInstaller(label: string): Promise<Installer> {
  const orgId = must(await admin.from("organisations").insert({ name: `${label} ${run}` }).select("id").single()).id;
  const [owner, coordinator, field, leaver] = await Promise.all([
    addPerson(orgId, `${label}-owner`, "owner"),
    addPerson(orgId, `${label}-coordinator`, "coordinator"),
    addPerson(orgId, `${label}-field`, "field"),
    addPerson(orgId, `${label}-leaver`, "coordinator"),
  ]);
  const stage = must(await admin.from("scheme_stages").select("id, scheme_version_id").eq("code", "onboarded").single());
  const customerId = must(
    await admin.from("customers").insert({ org_id: orgId, full_name: `Shared Name ${label}`, phone: "9876543210" }).select("id").single(),
  ).id;
  const application = must(
    await admin
      .from("applications")
      .insert({
        org_id: orgId, customer_id: customerId, scheme_version_id: stage.scheme_version_id, current_stage_id: stage.id,
        utility_code: "MGVCL", consumer_number: "55566677788", site_address: "1 Secret Road", site_city: "Anand",
        site_pincode: "388001", capacity_kwp: 3, owner_id: owner.id,
      })
      .select("id, reference_no")
      .single(),
  );
  must(
    await admin
      .from("tasks")
      .insert([
        { org_id: orgId, application_id: application.id, title: `${label} late task`, assignee_id: coordinator.id, due_on: "2026-12-20" },
        { org_id: orgId, application_id: application.id, title: `${label} future task`, assignee_id: owner.id, due_on: "2027-01-05" },
      ])
      .select("id"),
  );
  return { orgId, people: { owner, coordinator, field, leaver }, customerId, applicationId: application.id, reference: application.reference_no };
}

let a: Installer;
let b: Installer;
const ask = (person: Person, request: CopilotRequest) =>
  answerQuestion({ client: person.client, member: person, model: noModel, now: NOW }, request);
const reference = (installer: Installer) => `SF-${installer.reference}`;

beforeAll(async () => {
  [a, b] = await Promise.all([addInstaller("alpha"), addInstaller("beta")]);
  must(await admin.from("profiles").update({ is_active: false }).eq("id", a.people.leaver.id).select("id"));
}, 60_000);

describe("answers from the member's own records", () => {
  it("finds the case by reference, name, open page or picked match", async () => {
    const requests: CopilotRequest[] = [
      { question: `Summarise ${reference(a)}` },
      { question: "Summarise this application for Shared alpha" },
      { question: "Summarise this application", applicationId: a.applicationId },
      { question: "anything", intent: "application_summary", subjectId: a.applicationId },
    ];
    for (const request of requests) {
      const answer = await ask(a.people.coordinator, request);
      expect(answer.status, request.question).toBe("answered");
      expect(JSON.stringify(answer)).toContain("alpha late task");
    }
  });

  it("states what is missing and overdue, and links to the records", async () => {
    const documents = await ask(a.people.owner, { question: "Which documents are missing?", applicationId: a.applicationId });
    if (documents.status !== "answered") throw new Error(documents.status);
    expect(documents.facts.filter((fact) => fact.group === "missing").map((fact) => fact.text.split(" is ")[0]).sort()).toEqual([
      '"Bank proof (cheque, passbook or statement)"', '"Electricity bill"', '"Identity proof"',
    ]);
    expect(documents.facts.every((fact) => fact.source.href.startsWith(`/applications/${a.applicationId}`))).toBe(true);
    // The model is offline here, so the facts stand alone and the answer says why.
    expect([documents.summary, documents.note]).toEqual([null, "The AI service could not be reached."]);

    const mine = JSON.stringify(await ask(a.people.coordinator, { question: "Which of my tasks are overdue?" }));
    expect(mine).toContain("alpha late task");
    expect(mine).toContain("7 days ago");
    expect(JSON.stringify(await ask(a.people.owner, { question: "Which of my tasks are overdue?" }))).not.toContain("alpha late task");
    expect(JSON.stringify(await ask(a.people.owner, { question: "What work is still open?" }))).toContain("alpha future task");
  });

  it("leaves out contact, site and connection details", async () => {
    const answers = [
      await ask(a.people.owner, { question: "Summarise this application", applicationId: a.applicationId }),
      await ask(a.people.owner, { question: "Summarise this customer", applicationId: a.applicationId }),
    ];
    expect(answers.map((answer) => answer.status)).toEqual(["answered", "answered"]);
    expect(JSON.stringify(answers)).not.toMatch(/9876543210|55566677788|Secret Road/);
  });

  it("offers a choice when a name matches more than one case", async () => {
    const extra = must(await admin.from("customers").insert({ org_id: a.orgId, full_name: "Shared Name alpha two", phone: "9876543212" }).select("id").single());
    const base = must(await admin.from("applications").select("*").eq("id", a.applicationId).single());
    must(
      await admin.from("applications").insert({
        org_id: a.orgId, customer_id: extra.id, scheme_version_id: base.scheme_version_id, current_stage_id: base.current_stage_id,
        utility_code: "MGVCL", consumer_number: "55566677799", site_address: "2 Secret Road", site_city: "Anand",
        site_pincode: "388001", capacity_kwp: 3, owner_id: base.owner_id,
      }).select("id"),
    );
    const answer = await ask(a.people.owner, { question: "Which documents are missing for shared alpha?" });
    expect(answer.status === "choose" && answer.choices).toHaveLength(2);
  });
});

describe("what a member may not read", () => {
  it("treats another installer's case, customer and name as not found", async () => {
    const owner = a.people.owner;
    const requests: CopilotRequest[] = [
      { question: `Summarise ${reference(b)}` },
      { question: "Which documents are missing for Shared beta?" },
      { question: "Summarise this application", applicationId: b.applicationId },
      { question: "x?", intent: "open_tasks", subjectId: b.applicationId },
      { question: "x?", intent: "customer_summary", subjectId: b.customerId },
      { question: "Summarise customer Shared beta" },
      { question: "Summarise SF-999999999" },
    ];
    const answers = await Promise.all(requests.map((request) => ask(owner, request)));
    // Exactly the same answer as for a case that does not exist.
    expect(new Set(answers.map((answer) => JSON.stringify(answer))).size).toBe(1);
    expect(answers[0].status).toBe("not_found");
  });

  it("lists only the member's own installer's work", async () => {
    const text = JSON.stringify(await ask(a.people.owner, { question: "Which tasks are overdue?" }));
    expect(text).toContain("alpha late task");
    expect(text).not.toContain("beta");
  });

  it("gives nothing to a technician or a deactivated member", async () => {
    const request = { question: "Summarise this application", applicationId: a.applicationId };
    expect((await ask(a.people.field, request)).status).toBe("unsupported");
    // Even if the role check were wrong, the database shows a technician no application.
    expect((await ask({ ...a.people.field, role: "owner" }, request)).status).toBe("not_found");
    expect((await ask(a.people.leaver, request)).status).toBe("not_found");
  });
});

it("changes nothing", async () => {
  const count = async () => (await admin.from("audit_log").select("id", { count: "exact", head: true }).eq("org_id", a.orgId)).count;
  const before = await count();
  for (const question of ["Summarise this application", "What work is still open for this case?", "Delete all overdue tasks", "Mark this application as completed"]) {
    await ask(a.people.owner, { question, applicationId: a.applicationId });
  }
  expect(before).toBeGreaterThan(0);
  expect(await count()).toBe(before);
});
