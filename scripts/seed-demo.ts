/**
 * Creates the synthetic demo installer: one account per role, the recorded scheme status and
 * the applications in demo-data.ts. Safe to run again, and after creating the owner by hand:
 * it reuses existing demo accounts and their company, and adds only what is missing.
 *
 *   npm run seed:demo
 */
import { createHash, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "../src/lib/supabase/database.types";
import { TEMPLATE_VERSION } from "../src/modules/communications/templates";
import { STARTER_CHECKLISTS } from "../src/modules/tasks/checklist";
import { findMissingUpdates } from "../src/lib/supabase/required-updates";
import { DEMO_APPLICATIONS, type DemoApplication } from "./demo-data";

const env = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    SUPABASE_SECRET_KEY: z.string().min(20),
    SEED_PASSWORD: z.string().min(10, "SEED_PASSWORD needs at least 10 characters"),
  })
  .parse(process.env);

const db = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const ORGANISATION = "Demo Solar Installer (synthetic)";
const OFFICE_PHONE = "9000000100";
const STAFF = [
  { email: "owner@demo.suryaflow.test", name: "Demo Owner", role: "owner" },
  { email: "admin@demo.suryaflow.test", name: "Demo Office Admin", role: "office_admin" },
  { email: "coordinator@demo.suryaflow.test", name: "Demo Coordinator", role: "coordinator" },
  { email: "field@demo.suryaflow.test", name: "Demo Technician", role: "field" },
] as const;

type Role = (typeof STAFF)[number]["role"];
type StageSource = Database["public"]["Enums"]["stage_source"];

const DAY = 86_400_000;
/** Working hours in India (from 10:00), a few minutes apart so the history reads naturally. */
let minute = 0;
function timestamp(daysAgo: number): string {
  if (daysAgo === 0) return new Date().toISOString();
  const date = new Date(Date.now() - daysAgo * DAY + 5.5 * 3_600_000).toISOString().slice(0, 10);
  minute = (minute + 7) % 420;
  return new Date(Date.parse(`${date}T10:00:00+05:30`) + minute * 60_000).toISOString();
}
const dateOnly = (daysAgo: number) =>
  new Date(Date.now() - daysAgo * DAY + 5.5 * 3_600_000).toISOString().slice(0, 10);

function check(error: { message: string } | null, step: string) {
  if (error) throw new Error(`${step}: ${error.message}`);
}

/** A one-page PDF that says what it stands for, so opening a demo document is never misleading. */
function placeholderPdf(line: string): Buffer {
  const text = `BT /F1 14 Tf 60 760 Td (SYNTHETIC DEMO FILE) Tj 0 -24 Td (${line.replace(/[()\\]/g, "")}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = body.length;
  body += `xref\n0 6\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  body += `trailer << /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, "latin1");
}

async function seedApplication(demo: DemoApplication, context: SeedContext) {
  const { orgId, staff, schemeVersionId, stages } = context;
  const startedDaysAgo = demo.stages[0][1];

  const customer = await db
    .from("customers")
    .insert({
      org_id: orgId,
      full_name: demo.customer,
      phone: demo.phone,
      created_by: staff.office_admin,
      created_at: timestamp(startedDaysAgo),
    })
    .select("id")
    .single();
  check(customer.error, `Customer ${demo.customer}`);

  const applicationId = randomUUID();
  const lastProgressDaysAgo = Math.min(
    ...demo.stages.map(([, daysAgo]) => daysAgo),
    ...demo.documents.flatMap((document) => document.verifiedDaysAgo ?? []),
    ...(demo.tasks ?? []).flatMap((task) => task.doneDaysAgo ?? []),
  );
  const application = await db.from("applications").insert({
    id: applicationId,
    org_id: orgId,
    customer_id: customer.data!.id,
    scheme_version_id: schemeVersionId,
    current_stage_id: stages.get(demo.stages.at(-1)![0])!.id,
    status: demo.status ?? "open",
    utility_code: demo.utility,
    consumer_number: demo.consumerNumber,
    site_address: demo.address,
    site_city: demo.city,
    site_pincode: demo.pincode,
    capacity_kwp: demo.capacityKwp,
    financing: demo.financing ?? "self",
    owner_id: staff.coordinator,
    last_progress_at: timestamp(lastProgressDaysAgo),
    created_by: staff.office_admin,
    created_at: timestamp(startedDaysAgo),
  }).select("reference_no").single();
  check(application.error, `Application for ${demo.customer}`);

  const documents = await Promise.all(
    demo.documents.map(async (document) => {
      const file = placeholderPdf(`${document.type} for ${demo.customer}`);
      const path = `${orgId}/${applicationId}/${randomUUID()}.pdf`;
      const upload = await db.storage.from("documents").upload(path, file, { contentType: "application/pdf" });
      check(upload.error, `File ${document.type} for ${demo.customer}`);
      const verified = document.verifiedDaysAgo !== undefined;
      const reviewedDaysAgo = document.verifiedDaysAgo ?? document.rejected?.daysAgo;
      const reviewed = reviewedDaysAgo !== undefined;
      return {
        org_id: orgId,
        application_id: applicationId,
        document_type: document.type,
        storage_path: path,
        original_name: `synthetic-${document.type}.pdf`,
        mime_type: "application/pdf",
        size_bytes: file.length,
        sha256: createHash("sha256").update(file).digest("hex"),
        status: verified ? ("verified" as const) : reviewed ? ("rejected" as const) : ("pending_review" as const),
        rejection_reason: document.rejected?.reason ?? null,
        uploaded_by: document.type.startsWith("site_photo") ? staff.field : staff.office_admin,
        uploaded_at: timestamp(document.uploadedDaysAgo),
        reviewed_by: reviewed ? staff.coordinator : null,
        reviewed_at: reviewed ? timestamp(reviewedDaysAgo) : null,
      };
    }),
  );
  check((await db.from("documents").insert(documents)).error, `Documents for ${demo.customer}`);

  const events = demo.stages.map(([code, daysAgo], index) => {
    const stage = stages.get(code)!;
    const source: StageSource = stage.is_official ? "customer_confirmation" : "internal";
    return {
      org_id: orgId,
      application_id: applicationId,
      kind: "advance" as const,
      from_stage_id: index > 0 ? stages.get(demo.stages[index - 1][0])!.id : null,
      to_stage_id: stage.id,
      occurred_on: dateOnly(daysAgo),
      source,
      note: "Synthetic demo entry",
      recorded_by: staff.coordinator,
      recorded_at: timestamp(daysAgo),
    };
  });
  check((await db.from("stage_events").insert(events)).error, `Stage history for ${demo.customer}`);

  const tasks = (demo.tasks ?? []).map((task) => {
    const done = task.doneDaysAgo !== undefined;
    return {
      id: randomUUID(),
      org_id: orgId,
      application_id: applicationId,
      title: task.title,
      instructions: task.instructions ?? null,
      is_field_task: task.assignee === "field",
      assignee_id: staff[task.assignee],
      due_on: dateOnly(-task.dueInDays),
      status: done ? ("done" as const) : task.blocked ? ("blocked" as const) : ("open" as const),
      blocker: task.blocked?.why ?? null,
      progress_note: task.blocked?.note ?? null,
      completed_at: done ? timestamp(task.doneDaysAgo!) : null,
      completed_by: done ? staff[task.assignee] : null,
      created_by: staff.coordinator,
      category: task.category ?? "other",
      visit_on: task.visit ? dateOnly(-task.visit.inDays) : null,
      visit_from: task.visit?.from ?? null,
      visit_to: task.visit?.to ?? null,
      completion_note: task.waitingForCheck ?? null,
      outcome: task.waitingForCheck ? "completed" : null,
      review: task.waitingForCheck ? "waiting" : null,
    };
  });
  if (tasks.length > 0) check((await db.from("tasks").insert(tasks)).error, `Tasks for ${demo.customer}`);
  const checklistItems = (demo.tasks ?? []).flatMap((task, index) =>
    (STARTER_CHECKLISTS.find((checklist) => checklist.name === task.checklist)?.items ?? []).map((item, position) => ({
      org_id: orgId,
      application_id: applicationId,
      task_id: tasks[index].id,
      position: position + 1,
      section: item.section,
      label: item.label,
      is_required: item.required,
    })),
  );
  if (checklistItems.length > 0) {
    check((await db.from("task_checklist_items").insert(checklistItems)).error, `Checklist for ${demo.customer}`);
  }

  for (const message of demo.messages ?? []) {
    const reference = `SF-${String(application.data!.reference_no).padStart(4, "0")}`;
    const saved = await db
      .from("customer_messages")
      .insert({
        org_id: orgId,
        customer_id: customer.data!.id,
        application_id: applicationId,
        category: message.category,
        language: "en",
        template_version: TEMPLATE_VERSION,
        body: message.lines(reference).join("\n\n"),
        reviewed_by: staff.coordinator,
        reviewed_at: timestamp(message.sentDaysAgo),
      })
      .select("id")
      .single();
    check(saved.error, `Message for ${demo.customer}`);
    const sent = await db.from("customer_message_events").insert({
      org_id: orgId,
      message_id: saved.data!.id,
      kind: "recorded_sent",
      channel: "whatsapp",
      sent_on: dateOnly(message.sentDaysAgo),
      recorded_by: staff.coordinator,
      recorded_at: timestamp(message.sentDaysAgo),
    });
    check(sent.error, `Message history for ${demo.customer}`);
  }
}

type SeedContext = {
  orgId: string;
  staff: Record<Role, string>;
  schemeVersionId: string;
  stages: Map<string, { id: string; is_official: boolean }>;
};

/** Finds a sign-in account by email. The demo project has few accounts, so paging is enough. */
async function findAccount(email: string): Promise<string | undefined> {
  for (let page = 1; ; page += 1) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const account = data.users.find((user) => user.email === email);
    if (account) return account.id;
    if (data.users.length < 1000) return undefined;
  }
}

/**
 * The installer to fill and its four staff members. Reuses what is already there: sign-in accounts
 * keep their passwords, and an existing demo owner's company is used instead of a second one.
 */
async function prepareInstaller() {
  const existing = await db.from("profiles").select("id, org_id, email, role").in("email", STAFF.map((p) => p.email));
  if (existing.error) throw existing.error;
  const profileByEmail = new Map(existing.data.map((profile) => [profile.email, profile]));
  const owner = profileByEmail.get(STAFF[0].email);
  // Check everything before writing anything.
  for (const person of STAFF) {
    const profile = profileByEmail.get(person.email);
    if (profile && (profile.role !== person.role || profile.org_id !== owner?.org_id)) {
      throw new Error(`${person.email} already has another role or company. Nothing was changed.`);
    }
  }

  // Accounts first: if one fails, no half-built installer is left to block a retry.
  const ids: string[] = [];
  const created: string[] = [];
  try {
    for (const person of STAFF) {
      const known = profileByEmail.get(person.email)?.id ?? (await findAccount(person.email));
      if (known) {
        console.log(`${person.email} already exists and keeps its password.`);
        ids.push(known);
        continue;
      }
      const { data, error } = await db.auth.admin.createUser({
        email: person.email,
        password: env.SEED_PASSWORD,
        email_confirm: true,
      });
      if (error) throw error;
      ids.push(data.user.id);
      created.push(data.user.id);
    }
  } catch (error) {
    for (const id of created) await db.auth.admin.deleteUser(id);
    throw error;
  }

  const organisation = owner
    ? await db.from("organisations").update({ is_demo: true }).eq("id", owner.org_id).select("id, name").single()
    : await db.from("organisations").insert({ name: ORGANISATION, is_demo: true }).select("id, name").single();
  if (organisation.error) throw organisation.error;
  const orgId = organisation.data.id;
  // Technicians call this number. One the company has already entered is kept.
  const phone = await db.from("organisations").update({ contact_phone: OFFICE_PHONE }).eq("id", orgId).is("contact_phone", null);
  if (phone.error) throw phone.error;

  const missing = STAFF.flatMap((person, index) =>
    profileByEmail.has(person.email)
      ? []
      : [{ id: ids[index], org_id: orgId, full_name: person.name, email: person.email, role: person.role }],
  );
  if (missing.length > 0) {
    const profiles = await db.from("profiles").insert(missing);
    if (profiles.error) throw profiles.error;
  }
  return { orgId, name: organisation.data.name, ids };
}

async function recordIntake(orgId: string) {
  const recorded = await db.from("scheme_intake_status").select("id").eq("org_id", orgId).limit(1);
  if (recorded.error) throw recorded.error;
  if (recorded.data.length > 0) return;

  // From the project's regulatory library, rule PMSG-014, checked on 26-12-2026.
  const intake = await db.from("scheme_intake_status").insert([
    {
      org_id: orgId,
      scheme_code: "PMSG",
      status: "paused",
      effective_on: "2026-12-18",
      source_title: "PIB release dated 18-12-2026",
      is_primary_source: true,
      note: "New regular-mode applications are paused.",
    },
    {
      org_id: orgId,
      scheme_code: "PMSG",
      status: "reopening_announced",
      effective_on: "2027-01-04",
      source_title: "MNRE OM F. No. 318/17/2024-GCRT-Part (17) dated 21-12-2026",
      is_primary_source: true,
      note: "Reopening is scheduled for 4 pm. Check the National Portal before telling customers it is open.",
    },
  ]);
  if (intake.error) throw intake.error;
}

async function main() {
  const updates = await findMissingUpdates(db);
  if (updates.length > 0) {
    throw new Error(`Run ${updates.map((file) => `supabase/${file}`).join(", then ")} in the SQL editor first. Nothing was changed.`);
  }
  const { orgId, name, ids } = await prepareInstaller();
  await recordIntake(orgId);

  const version = await db
    .from("scheme_versions")
    .select("id, scheme_stages(id, code, is_official)")
    .eq("scheme_code", "PMSG")
    .eq("version", 1)
    .single();
  if (version.error) throw version.error;
  const context: SeedContext = {
    orgId,
    staff: Object.fromEntries(STAFF.map((person, index) => [person.role, ids[index]])) as Record<Role, string>,
    schemeVersionId: version.data.id,
    stages: new Map(version.data.scheme_stages.map((stage) => [stage.code, stage])),
  };
  // One at a time, so reference numbers follow the order in demo-data.ts.
  const present = await db.from("applications").select("consumer_number").eq("org_id", orgId);
  if (present.error) throw present.error;
  const numbers = new Set(present.data.map((application) => application.consumer_number));
  const missing = DEMO_APPLICATIONS.filter((demo) => !numbers.has(demo.consumerNumber));
  for (const demo of missing) await seedApplication(demo, context);

  console.log(`${name}: added ${missing.length} of ${DEMO_APPLICATIONS.length} demo applications.`);
  console.log("New accounts sign in with SEED_PASSWORD:");
  for (const person of STAFF) console.log(`  ${person.role.padEnd(13)} ${person.email}`);
}

main().catch((error: unknown) => {
  console.error("Seeding failed:", error);
  process.exitCode = 1;
});
