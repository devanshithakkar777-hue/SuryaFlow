import "server-only";
import { todayInIndia } from "@/lib/format";
import { param, type SearchParams } from "@/lib/search-params";
import { createClient } from "@/lib/supabase/server";
import { listTeam } from "@/modules/identity/queries";
import type { FigureName } from "./figures";
import { parseFilters, type AnalyticsFilters } from "./filters";
import { recordsSchema, reportSchema, type Report } from "./report";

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

export const RECORDS_PAGE_SIZE = 25;

export type RecordsRequest = { figure: FigureName; stage: string; nobody: boolean; page: number };

/** The records behind one figure. The database refuses everyone but an owner. */
export async function listFigureRecords(filters: AnalyticsFilters, { figure, stage, nobody, page }: RecordsRequest) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("analytics_records", {
    p_figure: figure,
    p_from: filters.from,
    p_to: filters.to,
    p_person: filters.personId || undefined,
    p_status: filters.status || undefined,
    p_utility: filters.utility || undefined,
    p_stage: stage || undefined,
    p_unassigned: nobody,
    p_limit: RECORDS_PAGE_SIZE,
    p_offset: (page - 1) * RECORDS_PAGE_SIZE,
  });
  if (error) throw new Error("Could not load the records behind this figure", { cause: error });
  const records = recordsSchema.parse(data);
  return { records, total: records[0]?.total ?? 0 };
}

/** The filters in the address, checked against the company's people and the known DISCOMs and stages. */
export async function readFilters(params: Awaited<SearchParams>) {
  const supabase = await createClient();
  const [team, utilities, stages] = await Promise.all([
    listTeam(),
    supabase.from("utilities").select("code, name").order("code"),
    supabase.from("scheme_stages").select("code, label").order("position"),
  ]);
  if (utilities.error) throw new Error("Could not load the DISCOMs", { cause: utilities.error });
  if (stages.error) throw new Error("Could not load the stages", { cause: stages.error });
  const [from, to, person, status, discom] = ["from", "to", "person", "status", "discom"].map((name) => param(params, name));
  return {
    ...parseFilters(
      { from, to, person, status, discom },
      {
        today: todayInIndia(),
        people: team.map((member) => member.id),
        utilities: utilities.data.map((utility) => utility.code),
      },
    ),
    people: team.map((member) => ({ value: member.id, label: member.full_name })),
    utilities: utilities.data.map(({ code, name }) => ({ value: code, label: name })),
    stages: stages.data.map(({ code, label }) => ({ value: code, label })),
  };
}
