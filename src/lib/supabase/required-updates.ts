import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

type Client = SupabaseClient<Database>;
type Probe = { file: string; run: (db: Client) => PromiseLike<{ error: { code: string } | null }> };

const NO_ID = "00000000-0000-0000-0000-000000000000";

/**
 * One harmless request per update file, for something only that file creates. The SQL editor setup
 * runs files by hand, so a skipped one must be named instead of failing page by page.
 * Add an entry with every new update file.
 */
const PROBES: readonly Probe[] = [
  {
    file: "update-20261226000006.sql",
    run: (db) => db.from("attention_queue").select("application_id").limit(1),
  },
  {
    file: "update-20261226000008.sql",
    run: (db) => db.from("application_list").select("id").limit(1),
  },
  {
    file: "update-20261226001000.sql",
    // Matches no application, so it changes nothing.
    run: (db) => db.rpc("sync_rule_findings", { p_org_id: NO_ID, p_application_id: NO_ID, p_findings: [] }),
  },
  {
    file: "update-20261226001500.sql",
    run: (db) => db.from("applications").select("documents_recheck_since").limit(1),
  },
  {
    // One file for every 20261227 migration. The probe asks for something the last of them creates.
    file: "update-20261227.sql",
    run: (db) => db.from("metric_applications").select("id").limit(1),
  },
  {
    // One file for every 20261228 migration. The probe asks for something the last of them creates.
    file: "update-20261228.sql",
    run: (db) => db.from("metric_messages").select("id").limit(1),
  },
];

/** Codes for a table, view, column or function that does not exist. */
const MISSING = new Set(["PGRST202", "PGRST205", "42P01", "42703", "42883"]);

/** Update files this database still needs, in the order to run them. Needs the server key. */
export async function findMissingUpdates(db: Client): Promise<string[]> {
  const results = await Promise.all(PROBES.map(({ run }) => run(db)));
  return PROBES.filter((_, index) => MISSING.has(results[index].error?.code ?? "")).map(({ file }) => file);
}
