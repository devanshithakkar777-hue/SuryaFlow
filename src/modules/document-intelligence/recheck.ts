import "server-only";
import { errorSummary } from "@/lib/error-summary";
import { refreshFindings } from "./service";

/**
 * Compares documents again after a customer or application was edited. The edit is already saved,
 * so a failure here is logged and does not turn it into an error for the person.
 */
export async function recheckDocuments(applicationIds: string[]): Promise<void> {
  const results = await Promise.allSettled(applicationIds.map(refreshFindings));
  results.forEach((result, index) => {
    if (result.status === "rejected") console.error("Document check failed", applicationIds[index], errorSummary(result.reason));
  });
}
