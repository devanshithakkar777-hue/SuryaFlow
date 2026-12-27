/**
 * Goes through every table, view and function the API offers, with real sessions against the local
 * Supabase stack: a technician without the task, another company's owner, and a signed-out caller.
 *
 * The lists below must match what the database exposes. Something new fails the first test until
 * someone decides here who may use it.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomBytes, randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import type { StaffRole } from "@/modules/identity/roles";

type Who = "owner" | "office_admin" | "coordinator" | "field" | "field2" | "outsider";
type Row = Record<string, unknown>;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("These tests only run against a local Supabase.");
}
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const secretKey = process.env.SUPABASE_SECRET_KEY ?? "";
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin = createClient<Database>(url, secretKey, options);
// The sweep names tables and functions as text, so these clients are untyped on purpose.
const server = createClient(url, secretKey, options);
const visitor = createClient(url, publicKey, options);
const run = randomUUID().slice(0, 8);
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

/** The same for every company, and readable by any signed-in member. */
const REFERENCE = [
  "ai_limits", "document_types", "scheme_document_requirements", "scheme_loan_limits", "scheme_stages",
  "scheme_versions", "schemes", "utilities",
];
/** Company records a technician can see a part of: their own profile, tasks and messages. */
const TECHNICIAN_SEES_OWN = [
  "application_activity", "documents", "notifications", "profiles", "task_checklist_items", "task_events", "tasks",
];
const OFFICE_ONLY = [
  "ai_history", "ai_runs", "ai_use_today", "ai_uses", "application_attention", "application_equipment",
  "application_list", "application_loans", "application_notes",
  "application_status_history", "application_worklist", "applications", "attention_acknowledgements",
  "attention_history", "attention_log", "attention_queue", "audit_log", "benchmark_trials",
  "checklist_templates", "customer_consents", "customer_contact_list",
  "customer_contact_withdrawals", "customer_contacts", "customer_follow_ups", "customer_list", "customer_message_events",
  "customer_message_list", "customer_messages", "customer_notes", "customers", "document_list", "escalations",
  "extracted_fields", "extraction_runs", "findings", "loan_events", "loan_steps", "metric_applications",
  "metric_document_decisions", "metric_documents", "metric_messages", "metric_requirements",
  "metric_stage_visits", "metric_tasks", "scheme_intake_status",
  "stage_events", "stage_targets", "task_list",
];
/** No company column, so each has its own test. */
const SPECIAL = ["organisations", "task_counts"];

/** Refusals about who is asking. A complaint about the values would mean the call got too far. */
const REFUSED =
  /permission denied|not allowed|office access|only an owner|not found|no longer applies|live application|cannot be reviewed|no open ai result|sign in/i;

const people = {} as Record<Who, { id: string; client: SupabaseClient }>;
const ids = {} as Record<
  "org" | "loan" | "secondOwner" | "otherOrg" | "customer" | "application" | "stage" | "nextStage" | "task" | "finishedTask" | "item"
  | "checklist" | "bill" | "receipt" | "misfiled" | "verified" | "run" | "field" | "finding" | "aiRun" | "message" | "equipment" | "contact"
  | "newAccount",
  string
>;

function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  if (result.data == null) throw new Error("Expected data");
  return result.data;
}

async function addAccount(label: string) {
  const email = `sweep-${label}-${run}@test.local`;
  const password = "local-test-password";
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  return { id: data.user.id, email, password };
}

async function addPerson(key: Who, org: string, role: StaffRole) {
  const { id, email, password } = await addAccount(key);
  await admin.from("profiles").insert({ id, org_id: org, full_name: `Sweep ${key}`, email, role }).throwOnError();
  const client = createClient(url, publicKey, options);
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  people[key] = { id, client };
}

async function call(who: Who, name: string, args: Row = {}) {
  const result = await people[who].client.rpc(name, args);
  if (result.error) throw new Error(`${name}: ${result.error.message}`);
  return result.data as string;
}

const file = (type: string, task?: string) => {
  const id = randomUUID();
  return {
    p_id: id, p_application_id: ids.application, p_document_type: type,
    p_storage_path: `${ids.org}/${ids.application}/${id}.jpg`, p_original_name: "sweep.jpg", p_mime_type: "image/jpeg",
    p_size_bytes: 10, p_sha256: randomBytes(32).toString("hex"), p_task_id: task,
  };
};

async function addFile(type: string, task?: string, who: Who = "owner") {
  const args = file(type, task);
  await call(who, "register_document", args);
  return args.p_id;
}

const task = (args: Row) =>
  call("coordinator", "save_task", { p_application_id: ids.application, p_assignee_id: people.field.id, ...args });
const connection = Number(`6${Date.now().toString().slice(-9)}0`);
const application = (customer: string, owner: string, number: number) => ({
  p_customer_id: customer, p_scheme_code: "PMSG", p_utility_code: "MGVCL", p_consumer_number: String(number),
  p_site_address: "1 Test Road", p_site_city: "Anand", p_site_pincode: "388001", p_capacity_kwp: 3,
  p_financing: "self", p_owner_id: owner,
});

beforeAll(async () => {
  const org = async (name: string) =>
    must(await admin.from("organisations").insert({ name: `${name} ${run}` }).select("id").single()).id;
  ids.org = await org("Sweep");
  ids.otherOrg = await org("Sweep other");
  await Promise.all([
    addPerson("owner", ids.org, "owner"), addPerson("office_admin", ids.org, "office_admin"),
    addPerson("coordinator", ids.org, "coordinator"), addPerson("field", ids.org, "field"),
    addPerson("field2", ids.org, "field"), addPerson("outsider", ids.otherOrg, "owner"),
  ]);
  ids.newAccount = (await addAccount("new")).id;

  // One company with at least one row in every table, made through the app's own functions where possible.
  ids.customer = await call("owner", "save_customer", { p_full_name: "Sweep Customer", p_phone: "9876543210" });
  ids.application = await call("owner", "create_application", application(ids.customer, people.owner.id, connection));
  const stages = must(await admin.from("scheme_stages").select("id, code, scheme_version_id, position").order("position"));
  const first = stages.find((stage) => stage.code === "onboarded")!;
  ids.stage = first.id;
  ids.nextStage = stages.find(
    (stage) => stage.scheme_version_id === first.scheme_version_id && stage.position > first.position,
  )!.id;
  await admin.from("applications")
    .update({ created_at: new Date(Date.now() - 9 * 86_400_000).toISOString() })
    .eq("id", ids.application).throwOnError();

  // A finished stage. Written directly, because the real step needs three verified documents.
  await admin.from("stage_events").insert({
    org_id: ids.org, application_id: ids.application, from_stage_id: ids.stage, to_stage_id: ids.nextStage,
    kind: "advance", occurred_on: today, source: "internal", recorded_by: people.owner.id,
  }).throwOnError();

  ids.checklist = await call("owner", "save_checklist_template", {
    p_name: "Sweep", p_items: [{ section: "handover", label: "Roof is clear", required: false }],
  });
  ids.task = await task({ p_title: "Open visit", p_checklist_id: ids.checklist });
  ids.item = must(await admin.from("task_checklist_items").select("id").eq("task_id", ids.task).limit(1).single()).id;
  ids.finishedTask = await task({ p_title: "Finished visit" });
  await addFile("site_photo_before", ids.finishedTask, "field");
  await call("field", "set_task_status", { p_id: ids.finishedTask, p_status: "done", p_note: "All done" });

  ids.receipt = await addFile("stage_evidence");
  ids.misfiled = await addFile("other");
  ids.verified = await addFile("stage_evidence");
  await call("owner", "review_document", { p_document_id: ids.verified, p_decision: "verified" });
  ids.bill = await addFile("electricity_bill");
  await call("owner", "start_manual_entry", {
    p_document_id: ids.bill, p_contract_version: "test", p_field_keys: ["consumer_name"],
  });
  ids.field = must(await admin.from("extracted_fields").select("id").eq("document_id", ids.bill).single()).id;
  ids.run = must(await admin.from("extraction_runs").select("id").eq("document_id", ids.bill).single()).id;
  ids.finding = must(
    await admin.from("findings").insert({
      org_id: ids.org, application_id: ids.application, document_id: ids.bill, source: "rule", code: "sweep",
      severity: "warning", message: "Sweep finding",
    }).select("id").single(),
  ).id;
  ids.aiRun = must(
    await admin.from("ai_runs").insert({
      org_id: ids.org, feature: "copilot", application_id: ids.application, requested_by: people.owner.id,
      provider: "test", model: "test", prompt_version: "test", status: "succeeded", duration_ms: 1,
    }).select("id").single(),
  ).id;
  await admin.from("benchmark_trials").insert({
    org_id: ids.org, dataset_version: "sweep", case_code: "SWEEP", method: "manual", participant: "test",
    familiarity: "test", sequence_no: 1, started_at: new Date(Date.now() - 1000).toISOString(),
    finished_at: new Date().toISOString(), human_ms: 1000, submitted: {}, recorded_by: people.owner.id,
  }).throwOnError();
  await call("owner", "save_stage_targets", { p_scheme_code: "PMSG", p_targets: { vendor_selected: 2 } });
  await call("owner", "add_customer_note", { p_id: randomUUID(), p_customer_id: ids.customer, p_body: "Sweep" });
  await call("owner", "record_customer_consent", consent());
  await admin.rpc("claim_ai_use", { p_member_id: people.owner.id, p_kind: "question" }).throwOnError();
  await call("owner", "add_application_note", { p_id: randomUUID(), p_application_id: ids.application, p_body: "Sweep" });
  await call("owner", "record_intake_status", {
    p_scheme_code: "PMSG", p_status: "observed_open", p_effective_on: today, p_source_title: "Sweep",
    p_is_primary_source: false,
  });
  // An overdue task gives the application a reason for attention.
  await admin.from("tasks").update({ due_on: "2026-01-01" }).eq("id", ids.task).throwOnError();
  const reason = must(
    await admin.from("application_attention").select("condition_key").eq("application_id", ids.application)
      .neq("kind", "official_deadline").limit(1).single(),
  );
  acknowledged = reason.condition_key!;
  await call("owner", "acknowledge_attention", ack());
  const second = await addAccount("second-owner");
  ids.secondOwner = second.id;
  await admin.from("profiles")
    .insert({ id: second.id, org_id: ids.org, full_name: "Sweep second owner", email: second.email, role: "owner" }).throwOnError();
  ids.loan = await call("coordinator", "create_application", {
    ...application(ids.customer, people.owner.id, connection + 2), p_financing: "loan",
  });
  await call("coordinator", "record_loan_event", FUNCTIONS.record_loan_event.args());
  const escalated = await call("coordinator", "escalate_application", FUNCTIONS.escalate_application.args());
  // Answered, so that the same call is possible again.
  await call("owner", "set_task_status", { p_id: escalated, p_status: "done" });
  ids.equipment = randomUUID();
  await call("owner", "save_equipment", equipment("SWEEP-1"));
  ids.message = await call("owner", "save_reviewed_message", message());
  await call("owner", "record_message_event", { p_message_id: ids.message, p_kind: "copied" });
  await call("owner", "withdraw_customer_contact", {
    p_contact_id: await call("owner", "record_customer_contact", contact()), p_reason: "Sweep",
  });
  ids.contact = await call("owner", "record_customer_contact", contact());
  await call("owner", "create_follow_up", { ...followUp(), p_message_id: undefined, p_contact_id: ids.contact });
  await call("coordinator", "set_application_status", { p_id: ids.application, p_status: "on_hold", p_reason: "Sweep" });
  await call("coordinator", "set_application_status", { p_id: ids.application, p_status: "open", p_reason: "Sweep" });
}, 90_000);

const contact = () => ({
  p_customer_id: ids.customer, p_application_id: ids.application, p_channel: "phone", p_topic: "progress",
  p_summary: "Asked how far it is", p_contacted_on: today,
});
const followUp = () => ({
  p_title: "Call back", p_due_on: today, p_assignee_id: people.coordinator.id, p_message_id: ids.message,
});
const consent = () => ({
  p_id: randomUUID(), p_customer_id: ids.customer, p_purpose: "messages", p_decision: "agreed", p_decided_on: today,
  p_method: "phone",
});
let acknowledged = "";
const ack = () => ({
  p_application_id: ids.application, p_condition_key: acknowledged, p_note: "Customer is away", p_look_again_on: today,
});
const equipment = (serial: string) => ({
  p_id: ids.equipment, p_application_id: ids.application, p_kind: "inverter", p_make: "Sample", p_model: "S-3",
  p_quantity: 1, p_serial_numbers: [serial],
});
const message = () => ({
  p_customer_id: ids.customer, p_application_id: ids.application, p_category: "general_follow_up", p_language: "en",
  p_body: "Hello, this is a synthetic message for a test.", p_template_version: "test",
});

/**
 * Every function with a complete call aimed at the first company's records.
 *  office: any office role. owner: the owner only. member: technicians too, but only for their own work.
 *  server: nobody signed in. own: takes no record, so another company's owner can only affect themselves.
 */
const FUNCTIONS: Record<string, { for: "office" | "owner" | "member" | "server"; own?: true; args: () => Row }> = {
  acknowledge_attention: { for: "office", args: ack },
  add_application_note: {
    for: "office", args: () => ({ p_id: randomUUID(), p_application_id: ids.application, p_body: "Not mine" }),
  },
  add_customer_note: {
    for: "office", args: () => ({ p_id: randomUUID(), p_customer_id: ids.customer, p_body: "Not mine" }),
  },
  add_team_member: { for: "owner", own: true, args: () => ({ p_user_id: ids.newAccount, p_full_name: "Not Mine", p_role: "owner" }) },
  claim_ai_use: { for: "server", args: () => ({ p_member_id: people.owner.id, p_kind: "question" }) },
  complete_extraction: { for: "server", args: () => ({ p_run_id: ids.run, p_result: {} }) },
  confirm_file_deleted: { for: "server", args: () => ({ p_document_id: ids.receipt }) },
  create_application: { for: "office", args: () => application(ids.customer, people.owner.id, connection + 1) },
  analytics_records: { for: "owner", own: true, args: () => ({ p_figure: "active", p_from: today, p_to: today }) },
  customer_changes: { for: "office", args: () => ({ p_customer_id: ids.customer }) },
  escalate_application: {
    for: "office", args: () => ({ p_application_id: ids.application, p_to: ids.secondOwner, p_reason: "Not mine" }),
  },
  management_analytics: { for: "owner", own: true, args: () => ({ p_from: today, p_to: today }) },
  mark_notifications_read: { for: "member", own: true, args: () => ({}) },
  my_finished_sites: { for: "member", own: true, args: () => ({}) },
  my_task_sites: { for: "member", own: true, args: () => ({}) },
  record_ai_outcome: { for: "office", args: () => ({ p_run_id: ids.aiRun, p_outcome: "used" }) },
  record_password_reset: { for: "owner", args: () => ({ p_member_id: people.field2.id }) },
  record_benchmark_trial: { for: "office", own: true, args: () => ({ p_trial: {} }) },
  record_customer_consent: { for: "office", args: consent },
  record_intake_status: {
    for: "office", own: true,
    args: () => ({
      p_scheme_code: "PMSG", p_status: "observed_open", p_effective_on: today, p_source_title: "Not mine",
      p_is_primary_source: false,
    }),
  },
  create_follow_up: { for: "office", args: followUp },
  record_customer_contact: { for: "office", args: contact },
  withdraw_customer_contact: { for: "office", args: () => ({ p_contact_id: ids.contact, p_reason: "Not mine" }) },
  record_loan_event: {
    for: "office",
    args: () => ({ p_application_id: ids.loan, p_kind: "applied", p_occurred_on: today, p_source: "phone_call" }),
  },
  record_message_event: { for: "office", args: () => ({ p_message_id: ids.message, p_kind: "copied" }) },
  record_stage: {
    for: "office",
    args: () => ({
      p_application_id: ids.application, p_expected_stage_id: ids.stage, p_to_stage_id: ids.nextStage,
      p_kind: "advance", p_occurred_on: today, p_source: "internal",
    }),
  },
  refresh_attention_log: { for: "office", own: true, args: () => ({}) },
  register_document: { for: "member", args: () => file("site_photo_before", ids.task) },
  remove_document_file: { for: "owner", args: () => ({ p_document_id: ids.misfiled, p_reason: "Not mine" }) },
  reopen_document_review: { for: "office", args: () => ({ p_document_id: ids.verified, p_reason: "Not mine" }) },
  remove_equipment: { for: "office", args: () => ({ p_id: ids.equipment, p_reason: "Not mine" }) },
  review_document: { for: "office", args: () => ({ p_document_id: ids.receipt, p_decision: "verified" }) },
  review_field: { for: "office", args: () => ({ p_field_id: ids.field, p_decision: "corrected", p_final_value: "X" }) },
  review_finding: { for: "office", args: () => ({ p_finding_id: ids.finding, p_decision: "confirmed" }) },
  review_task: { for: "office", args: () => ({ p_id: ids.finishedTask, p_accept: true }) },
  save_checklist_template: {
    for: "office",
    args: () => ({ p_id: ids.checklist, p_name: "Not mine", p_items: [{ section: "handover", label: "Mine", required: true }] }),
  },
  save_company_details: { for: "owner", own: true, args: () => ({ p_name: `Sweep renamed ${run}`, p_address: "1 Test Road" }) },
  save_customer: { for: "office", args: () => ({ p_id: ids.customer, p_full_name: "Not Mine", p_phone: "9876543211" }) },
  save_equipment: { for: "office", args: () => equipment("SWEEP-2") },
  save_monitoring_settings: {
    for: "owner", own: true,
    args: () => ({ p_inactivity_days: 9, p_external_wait_days: 20, p_document_grace_days: 3, p_official_warning_days: 5 }),
  },
  save_reviewed_message: { for: "office", args: message },
  save_stage_targets: {
    for: "owner", own: true, args: () => ({ p_scheme_code: "PMSG", p_targets: { vendor_selected: 4 } }),
  },
  save_task: { for: "office", args: () => ({ p_application_id: ids.application, p_id: ids.task, p_title: "Not mine", p_reason: "Rain" }) },
  set_application_status: { for: "office", args: () => ({ p_id: ids.application, p_status: "on_hold", p_reason: "Not mine" }) },
  set_checklist_item: { for: "member", args: () => ({ p_item_id: ids.item, p_state: "done" }) },
  set_contact_phone: { for: "owner", own: true, args: () => ({ p_phone: "9876543211" }) },
  set_task_status: { for: "member", args: () => ({ p_id: ids.task, p_status: "in_progress" }) },
  start_extraction: {
    for: "server",
    args: () => ({
      p_org_id: ids.org, p_document_id: ids.bill, p_requested_by: people.owner.id, p_provider: "test", p_model: "test",
      p_prompt_version: "test", p_contract_version: "test",
    }),
  },
  start_manual_entry: {
    for: "office", args: () => ({ p_document_id: ids.bill, p_contract_version: "test", p_field_keys: ["consumer_name"] }),
  },
  sync_rule_findings: { for: "server", args: () => ({ p_org_id: ids.org, p_application_id: ids.application, p_findings: [] }) },
  update_application: {
    for: "office",
    args: () => {
      const { p_customer_id, p_scheme_code, ...rest } = application(ids.customer, people.owner.id, connection);
      void [p_customer_id, p_scheme_code];
      return { ...rest, p_id: ids.application, p_site_city: "Not mine" };
    },
  },
};
const COMPANY = [...TECHNICIAN_SEES_OWN, ...OFFICE_ONLY].sort();
const ALL = [...REFERENCE, ...COMPANY, ...SPECIAL].sort();
const functions = (match: (entry: (typeof FUNCTIONS)[string]) => boolean) =>
  Object.keys(FUNCTIONS).filter((name) => match(FUNCTIONS[name]));

async function companyRows(table: string) {
  const rows = must(await server.from(table).select("*").eq("org_id", ids.org)) as Row[];
  // evaluated_at is the time of the question, not part of the record.
  return rows.map((row) => JSON.stringify({ ...row, evaluated_at: undefined })).sort();
}

/** Calls each function and returns the ones that were not refused because of who asked. */
async function notRefused(client: SupabaseClient, names: string[], pattern = REFUSED) {
  const open: string[] = [];
  for (const name of names) {
    const { error } = await client.rpc(name, FUNCTIONS[name].args());
    if (!error || !pattern.test(error.message)) open.push(`${name}: ${error?.message ?? "allowed"}`);
  }
  return open;
}

describe("the whole API", () => {
  it("is listed here, so nothing new goes unchecked", async () => {
    const response = await fetch(`${url}/rest/v1/`, { headers: { apikey: secretKey, Authorization: `Bearer ${secretKey}` } });
    const paths = Object.keys(((await response.json()) as { paths: Row }).paths);
    expect(paths.filter((path) => path.startsWith("/rpc/")).map((path) => path.slice(5)).sort())
      .toEqual(Object.keys(FUNCTIONS).sort());
    expect(paths.filter((path) => /^\/[a-z]/.test(path) && !path.startsWith("/rpc/")).map((path) => path.slice(1)).sort())
      .toEqual(ALL);
  });

  it("has a row of the first company in every table, so an empty answer means something", async () => {
    const empty: string[] = [];
    for (const table of COMPANY) if ((await companyRows(table)).length === 0) empty.push(table);
    expect(empty).toEqual([]);
  });
});

describe("reading", () => {
  it("gives a signed-out visitor no table, view or function", async () => {
    const open: string[] = [];
    for (const table of ALL) {
      const { error } = await visitor.from(table).select("*").limit(1);
      if (error?.code !== "42501") open.push(table);
    }
    expect(open).toEqual([]);
    expect(await notRefused(visitor, Object.keys(FUNCTIONS), /permission denied/)).toEqual([]);
  });

  it("shows another company's owner nothing of this one", async () => {
    const leaks: string[] = [];
    for (const table of COMPANY) {
      const rows = must(await people.outsider.client.from(table).select("org_id")) as { org_id: string }[];
      if (rows.some((row) => row.org_id !== ids.otherOrg)) leaks.push(table);
    }
    expect(leaks).toEqual([]);
    const companies = must(await people.outsider.client.from("organisations").select("id")) as { id: string }[];
    expect(companies.map((company) => company.id)).toEqual([ids.otherOrg]);
    const counts = must(await people.outsider.client.from("task_counts").select("*")) as Row[];
    expect(counts.flatMap((row) => Object.values(row)).filter((value) => Number(value) > 0)).toEqual([]);
    for (const name of ["my_task_sites", "my_finished_sites"]) {
      expect(must(await people.outsider.client.rpc(name))).toEqual([]);
    }
  });

  it("shows a technician without the task only their own profile", async () => {
    const seen: string[] = [];
    for (const table of COMPANY) {
      const rows = must(await people.field2.client.from(table).select("*")) as Row[];
      if (rows.length > 0) seen.push(table);
    }
    expect(seen).toEqual(["profiles"]);
    expect(must(await people.field2.client.from("profiles").select("id"))).toEqual([{ id: people.field2.id }]);
    expect(must(await people.field2.client.rpc("my_task_sites"))).toEqual([]);
    expect(must(await people.field2.client.rpc("my_finished_sites"))).toEqual([]);
  });

  it("shows the technician who has the task that work, and no office record", async () => {
    const seen: string[] = [];
    for (const table of COMPANY) {
      const rows = must(await people.field.client.from(table).select("*")) as Row[];
      if (rows.length > 0) seen.push(table);
    }
    expect(seen).toEqual(TECHNICIAN_SEES_OWN);
    const photos = must(await people.field.client.from("documents").select("task_id")) as Row[];
    expect(photos.map((photo) => photo.task_id)).toEqual([ids.finishedTask]);
    const activity = must(await people.field.client.from("application_activity").select("kind")) as { kind: string }[];
    expect(activity.map((row) => row.kind).filter((kind) => !/^task_|^document_uploaded$/.test(kind))).toEqual([]);
  });
});

describe("writing", () => {
  it("has no direct write for anyone signed in, apart from the owner's team page", async () => {
    const open: string[] = [];
    for (const who of ["owner", "field", "outsider"] as const) {
      for (const table of [...REFERENCE, ...COMPANY, "organisations"].filter((name) => name !== "profiles")) {
        const column = table === "organisations" || !COMPANY.includes(table) ? undefined : "org_id";
        const target = people[who].client.from(table);
        const removed = column ? await target.delete().eq(column, ids.org) : await target.delete().not("ctid", "is", null);
        const added = await people[who].client.from(table).insert({ org_id: ids.org });
        // 42501: no permission. 55000 and 0A000: a view that cannot be written. PGRST204, 42703: no such column.
        if (!["42501", "55000", "0A000"].includes(removed.error?.code ?? "")) open.push(`${who} delete ${table}`);
        if (!["42501", "55000", "0A000", "PGRST204"].includes(added.error?.code ?? "")) open.push(`${who} insert ${table}`);
      }
    }
    expect(open).toEqual([]);
  });

  it("refuses every function to the wrong caller and changes nothing", async () => {
    const before = await Promise.all(COMPANY.map(companyRows));
    const company = async () => must(await admin.from("organisations").select("*").eq("id", ids.org).single());
    const settings = await company();

    const technician = functions((entry) => !(entry.for === "member" && entry.own));
    expect(await notRefused(people.field2.client, technician)).toEqual([]);
    expect(await notRefused(people.outsider.client, functions((entry) => !entry.own))).toEqual([]);
    for (const who of ["office_admin", "coordinator"] as const) {
      const closed = functions((entry) => entry.for === "owner" || entry.for === "server");
      expect(await notRefused(people[who].client, closed)).toEqual([]);
    }
    expect(await notRefused(people.office_admin.client, ["record_intake_status", "reopen_document_review"])).toEqual([]);
    // These act on the caller's own company or messages, so they succeed without touching this one.
    for (const name of ["save_company_details", "save_monitoring_settings", "save_stage_targets", "set_contact_phone", "mark_notifications_read", "record_intake_status"]) {
      await call("outsider", name, FUNCTIONS[name].args());
    }

    expect(await Promise.all(COMPANY.map(companyRows))).toEqual(before);
    expect(await company()).toEqual(settings);
  });

  it("accepts the same calls from the right person, so the refusals above were about the caller", async () => {
    const failed: string[] = [];
    const last = ["set_application_status"];
    const names = functions((entry) => entry.for !== "server").filter(
      // Its rules about the trial itself are tested in benchmark.test.ts. The stage needs verified documents.
      (name) => !["record_benchmark_trial", "record_stage", "start_manual_entry", ...last].includes(name),
    );
    for (const name of [...names, ...last]) {
      const { error } = await people.owner.client.rpc(name, FUNCTIONS[name].args());
      if (error) failed.push(`${name}: ${error.message}`);
    }
    expect(failed).toEqual([]);
  });
});
