/**
 * Proves the database's access rules with real sessions against the local Supabase stack.
 * It creates accounts and rows, so it refuses to run against anything but localhost.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import type { StaffRole } from "@/modules/identity/roles";

type Client = SupabaseClient<Database>;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("Access-rule tests only run against a local Supabase.");
}

const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin: Client = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY ?? "", options);
const password = "local-test-password";
const run = randomUUID().slice(0, 8);

function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  if (result.data == null) throw new Error("Expected data");
  return result.data;
}

async function createAccount(label: string) {
  const email = `${label}-${run}@test.local`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  return { id: data.user.id, email };
}

async function signIn(email: string): Promise<Client> {
  const client = createClient<Database>(url, publishableKey, options);
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

async function createInstaller(label: string, roles: StaffRole[]) {
  const org = must(await admin.from("organisations").insert({ name: `${label} ${run}` }).select("id").single());
  const members = {} as Record<StaffRole, { id: string; client: Client }>;
  for (const role of roles) {
    const account = await createAccount(`${label}-${role}`);
    const { error } = await admin
      .from("profiles")
      .insert({ id: account.id, org_id: org.id, full_name: `${label} ${role}`, email: account.email, role });
    if (error) throw error;
    members[role] = { id: account.id, client: await signIn(account.email) };
  }

  const stage = must(
    await admin.from("scheme_stages").select("id, scheme_version_id").eq("code", "onboarded").single(),
  );
  const customer = must(
    await admin
      .from("customers")
      .insert({ org_id: org.id, full_name: `${label} customer`, phone: "9876543210" })
      .select("id")
      .single(),
  );
  const application = must(
    await admin
      .from("applications")
      .insert({
        org_id: org.id,
        customer_id: customer.id,
        scheme_version_id: stage.scheme_version_id,
        current_stage_id: stage.id,
        utility_code: "MGVCL",
        consumer_number: "12345678901",
        site_address: "1 Test Road",
        site_city: "Anand",
        site_pincode: "388001",
        capacity_kwp: 3,
        owner_id: members.owner.id,
        // Past the two days a new case has before missing documents are raised.
        created_at: new Date(Date.now() - 3 * 86_400_000).toISOString(),
      })
      .select("id")
      .single(),
  );
  return { orgId: org.id, members, stageId: stage.id, customerId: customer.id, applicationId: application.id };
}

type Installer = Awaited<ReturnType<typeof createInstaller>>;
let a: Installer;
let b: Installer;
let ownTaskId: string;

beforeAll(async () => {
  [a, b] = await Promise.all([
    createInstaller("alpha", ["owner", "office_admin", "coordinator", "field"]),
    createInstaller("beta", ["owner"]),
  ]);
  const tasks = must(
    await admin
      .from("tasks")
      .insert([
        { org_id: a.orgId, application_id: a.applicationId, title: "Mine", assignee_id: a.members.field.id },
        { org_id: a.orgId, application_id: a.applicationId, title: "Someone else's", assignee_id: a.members.owner.id },
      ])
      .select("id, title"),
  );
  ownTaskId = tasks.find((task) => task.title === "Mine")!.id;
}, 60_000);

describe("installer isolation", () => {
  it("shows each installer only its own rows in every readable tenant table", async () => {
    for (const table of ["organisations", "profiles", "customers", "applications", "tasks", "audit_log"] as const) {
      const rows = must(await a.members.owner.client.from(table).select("*")) as { id: unknown; org_id?: string }[];
      expect(rows.length, table).toBeGreaterThan(0);
      for (const row of rows) expect(row.org_id ?? row.id, table).toBe(a.orgId);
    }
  });

  it("refuses rows that point at another installer's parent, even from the server", async () => {
    const { error } = await admin
      .from("tasks")
      .insert({ org_id: a.orgId, application_id: b.applicationId, title: "Crossed" });
    expect(error?.code).toBe("23503");
  });

  it("does not let an owner change another installer's team", async () => {
    const rows = must(
      await a.members.owner.client
        .from("profiles")
        .update({ is_active: false })
        .eq("id", b.members.owner.id)
        .select("id"),
    );
    expect(rows).toEqual([]);
  });

  it("gives signed-out visitors nothing", async () => {
    const anonymous = createClient<Database>(url, publishableKey, options);
    const { error } = await anonymous.from("customers").select("id");
    expect(error?.code).toBe("42501");
  });
});

describe("roles", () => {
  it("limits a field technician to their own tasks and profile", async () => {
    const { client, id } = a.members.field;
    expect(must(await client.from("tasks").select("id"))).toEqual([{ id: ownTaskId }]);
    expect(must(await client.from("profiles").select("id"))).toEqual([{ id }]);
    for (const table of ["customers", "applications", "audit_log", "stage_events", "findings"] as const) {
      expect(must(await client.from(table).select("id")), table).toEqual([]);
    }
  });

  it("lets only an owner add members or change roles", async () => {
    const account = await createAccount("newcomer");
    const args = { p_user_id: account.id, p_full_name: "New Person", p_role: "coordinator" as const };

    const denied = await a.members.coordinator.client.rpc("add_team_member", args);
    expect(denied.error?.code).toBe("42501");
    const selfPromotion = must(
      await a.members.coordinator.client
        .from("profiles")
        .update({ role: "owner" })
        .eq("id", a.members.coordinator.id)
        .select("id"),
    );
    expect(selfPromotion).toEqual([]);

    const allowed = await a.members.owner.client.rpc("add_team_member", args);
    expect(allowed.error).toBeNull();
    const entry = must(
      await a.members.owner.client
        .from("audit_log")
        .select("actor_id, action")
        .eq("entity", "profiles")
        .eq("entity_id", account.id),
    );
    expect(entry).toEqual([{ actor_id: a.members.owner.id, action: "insert" }]);

    // An account that already belongs to an installer cannot be claimed by another.
    const claimed = await b.members.owner.client.rpc("add_team_member", args);
    expect(claimed.error?.code).toBe("23505");
  });

  it("cuts off a deactivated member at once, using their existing session", async () => {
    const { client, id } = a.members.office_admin;
    expect(must(await client.from("customers").select("id"))).toHaveLength(1);
    must(await a.members.owner.client.from("profiles").update({ is_active: false }).eq("id", id).select("id"));
    expect(must(await client.from("customers").select("id"))).toEqual([]);
    expect(must(await client.from("scheme_stages").select("id"))).toEqual([]);
  });

  it("keeps at least one active owner", async () => {
    const { error } = await b.members.owner.client
      .from("profiles")
      .update({ is_active: false })
      .eq("id", b.members.owner.id);
    expect(error?.code).toBe("23514");
  });
});

describe("attention queue", () => {
  it("explains why an application needs attention, and hides it from other roles and installers", async () => {
    const queue = must(await a.members.owner.client.from("attention_queue").select("application_id, reasons"));
    expect(queue).toHaveLength(1);
    expect(queue[0].application_id).toBe(a.applicationId);
    const reasons = queue[0].reasons as { kind: string; detail: string }[];
    expect(reasons.map((reason) => reason.kind)).toEqual(Array(3).fill("missing_document"));

    expect(must(await a.members.field.client.from("attention_queue").select("application_id"))).toEqual([]);
    const other = must(await b.members.owner.client.from("attention_queue").select("application_id"));
    expect(other).toEqual([{ application_id: b.applicationId }]);
  });

  it("raises an overdue task and lack of progress, and clears them when they are resolved", async () => {
    const kinds = async () => {
      const row = must(
        await b.members.owner.client.from("application_attention").select("kind").neq("kind", "missing_document"),
      );
      return row.map((reason) => reason.kind).sort();
    };
    const task = must(
      await admin
        .from("tasks")
        .insert({ org_id: b.orgId, application_id: b.applicationId, title: "Late task", due_on: "2020-01-01", assignee_id: b.members.owner.id })
        .select("id")
        .single(),
    );
    must(
      await admin
        .from("applications")
        .update({ last_progress_at: "2020-01-01T00:00:00Z" })
        .eq("id", b.applicationId)
        .select("id"),
    );
    expect(await kinds()).toEqual(["inactive", "overdue_task"]);

    must(await admin.from("tasks").update({ status: "cancelled" }).eq("id", task.id).select("id"));
    must(
      await admin
        .from("applications")
        .update({ last_progress_at: new Date().toISOString() })
        .eq("id", b.applicationId)
        .select("id"),
    );
    expect(await kinds()).toEqual([]);
  });
});

describe("history and integrity", () => {
  it("has no direct write path for operational records", async () => {
    const { client } = a.members.owner;
    const attempts = [
      client.from("customers").insert({ org_id: a.orgId, full_name: "Direct", phone: "9876543210" }),
      client.from("applications").update({ status: "completed" }).eq("id", a.applicationId),
      client.from("audit_log").delete().eq("org_id", a.orgId),
      client.from("profiles").update({ org_id: b.orgId }).eq("id", a.members.field.id),
    ];
    for (const { error } of await Promise.all(attempts)) expect(error?.code).toBe("42501");
  });

  it("keeps audit and stage history append-only even for the server key", async () => {
    const event = must(
      await admin
        .from("stage_events")
        .insert({
          org_id: a.orgId,
          application_id: a.applicationId,
          kind: "advance",
          to_stage_id: a.stageId,
          occurred_on: "2026-12-26",
          source: "internal",
          recorded_by: a.members.owner.id,
        })
        .select("id")
        .single(),
    );
    const changed = await admin.from("stage_events").update({ note: "edited" }).eq("id", event.id);
    expect(changed.error?.code).toBe("23001");
    const deleted = await admin.from("audit_log").delete().eq("org_id", a.orgId);
    expect(deleted.error?.code).toBe("23001");
  });

  it("keeps evidence inside its own application", async () => {
    const original = must(await admin.from("applications").select("*").eq("id", a.applicationId).single());
    const second = must(
      await admin
        .from("applications")
        .insert({
          org_id: original.org_id,
          customer_id: original.customer_id,
          scheme_version_id: original.scheme_version_id,
          current_stage_id: original.current_stage_id,
          utility_code: original.utility_code,
          consumer_number: "98765432109",
          site_address: original.site_address,
          site_city: original.site_city,
          site_pincode: original.site_pincode,
          capacity_kwp: original.capacity_kwp,
          owner_id: original.owner_id,
          status: "withdrawn",
        })
        .select("id")
        .single(),
    );
    const { error } = await admin.from("documents").insert({
      org_id: a.orgId,
      application_id: second.id,
      task_id: ownTaskId,
      document_type: "other",
      storage_path: `${a.orgId}/${randomUUID()}.pdf`,
      original_name: "photo.pdf",
      mime_type: "application/pdf",
      size_bytes: 10,
      sha256: "1".repeat(64),
      uploaded_by: a.members.owner.id,
    });
    expect(error?.code).toBe("23503");
  });

  it("freezes a published scheme version", async () => {
    const { error } = await admin.from("scheme_stages").update({ official_due_days: 99 }).eq("id", a.stageId);
    expect(error?.code).toBe("23001");
  });

  it("allows one live application per electricity connection", async () => {
    const original = must(await admin.from("applications").select("*").eq("id", a.applicationId).single());
    const { error } = await admin.from("applications").insert({
      org_id: original.org_id,
      customer_id: original.customer_id,
      scheme_version_id: original.scheme_version_id,
      current_stage_id: original.current_stage_id,
      utility_code: original.utility_code,
      consumer_number: original.consumer_number,
      site_address: original.site_address,
      site_city: original.site_city,
      site_pincode: original.site_pincode,
      capacity_kwp: original.capacity_kwp,
      owner_id: original.owner_id,
    });
    expect(error?.code).toBe("23505");
  });

  it("refuses to mark a document verified without a named reviewer", async () => {
    const { error } = await admin.from("documents").insert({
      org_id: a.orgId,
      application_id: a.applicationId,
      document_type: "electricity_bill",
      storage_path: `${a.orgId}/${randomUUID()}.pdf`,
      original_name: "bill.pdf",
      mime_type: "application/pdf",
      size_bytes: 10,
      sha256: "0".repeat(64),
      status: "verified",
      uploaded_by: a.members.owner.id,
    });
    expect(error?.code).toBe("23514");
  });

  it("gives members no direct access to stored files", async () => {
    const path = `${a.orgId}/${randomUUID()}.pdf`;
    const file = new Blob(["%PDF-1.4"], { type: "application/pdf" });
    const upload = await admin.storage.from("documents").upload(path, file);
    expect(upload.error).toBeNull();
    const download = await a.members.owner.client.storage.from("documents").download(path);
    expect(download.data).toBeNull();
    const memberUpload = await a.members.owner.client.storage.from("documents").upload(`${path}.2.pdf`, file);
    expect(memberUpload.error).not.toBeNull();
  });
});
