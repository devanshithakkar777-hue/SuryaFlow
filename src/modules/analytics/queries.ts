import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AnalyticsFilters } from "./filters";
import { reportSchema, type Report } from "./report";

/** All figures of the Analytics page. The database refuses everyone but an owner. */
export async function getAnalyticsReport(filters: AnalyticsFilters): Promise<Report> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("management_analytics", {
    p_from: filters.from,
    p_to: filters.to,
    p_person: filters.personId || undefined,
    p_status: filters.status || undefined,
    p_utility: filters.utility || undefined,
  });
  if (error) throw new Error("Could not load the analytics", { cause: error });
  return reportSchema.parse(data);
}

export async function listUtilityOptions() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("utilities").select("code, name").order("code");
  if (error) throw new Error("Could not load the DISCOMs", { cause: error });
  return data.map(({ code, name }) => ({ value: code, label: name }));
}
