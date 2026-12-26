/**
 * Creates the demo installer, one account per role and the recorded scheme status.
 * Safe to run again: it stops if the demo installer already exists.
 *
 *   npm run seed:demo
 */
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "../src/lib/supabase/database.types";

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
const STAFF = [
  { email: "owner@demo.suryaflow.test", name: "Demo Owner", role: "owner" },
  { email: "admin@demo.suryaflow.test", name: "Demo Office Admin", role: "office_admin" },
  { email: "coordinator@demo.suryaflow.test", name: "Demo Coordinator", role: "coordinator" },
  { email: "field@demo.suryaflow.test", name: "Demo Technician", role: "field" },
] as const;

async function main() {
  const existing = await db.from("organisations").select("id").eq("name", ORGANISATION).limit(1);
  if (existing.error) throw existing.error;
  if (existing.data.length > 0) {
    console.log("The demo installer already exists. Nothing was changed.");
    return;
  }

  // Accounts first: if one fails, no half-built installer is left to block a retry.
  const ids: string[] = [];
  try {
    for (const person of STAFF) {
      const { data, error } = await db.auth.admin.createUser({
        email: person.email,
        password: env.SEED_PASSWORD,
        email_confirm: true,
      });
      if (error) throw error;
      ids.push(data.user.id);
    }
  } catch (error) {
    for (const id of ids) await db.auth.admin.deleteUser(id);
    throw error;
  }

  const organisation = await db.from("organisations").insert({ name: ORGANISATION }).select("id").single();
  if (organisation.error) throw organisation.error;
  const orgId = organisation.data.id;

  const profiles = await db.from("profiles").insert(
    STAFF.map((person, index) => ({
      id: ids[index],
      org_id: orgId,
      full_name: person.name,
      email: person.email,
      role: person.role,
    })),
  );
  if (profiles.error) throw profiles.error;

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

  console.log("Created the demo installer. Sign in with SEED_PASSWORD as:");
  for (const person of STAFF) console.log(`  ${person.role.padEnd(13)} ${person.email}`);
}

main().catch((error: unknown) => {
  console.error("Seeding failed:", error);
  process.exitCode = 1;
});
