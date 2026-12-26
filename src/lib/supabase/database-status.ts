import "server-only";
import { createAdminClient } from "./admin";
import { findMissingUpdates } from "./required-updates";

let upToDate = false;

/** Asks the database until it is complete once, then never again while this server runs. */
export async function getMissingUpdates(): Promise<string[]> {
  if (upToDate) return [];
  try {
    const missing = await findMissingUpdates(createAdminClient());
    upToDate = missing.length === 0;
    if (!upToDate) console.error("Database updates not run:", missing.join(", "));
    return missing;
  } catch (error) {
    // Not knowing is no reason to block a page that may well work.
    console.error("Database check failed", error);
    return [];
  }
}
