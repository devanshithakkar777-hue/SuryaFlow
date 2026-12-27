import "server-only";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { DATASET_VERSION } from "./dataset";
import { parseReports } from "./reports";
import { submissionSchema } from "./scoring";
import type { Trial } from "./summary";

const storedSubmission = z.object({ final: submissionSchema, ai: submissionSchema.nullable(), failedDocuments: z.number() });

export async function listTrials(): Promise<Trial[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("benchmark_trials")
    .select("*")
    .eq("dataset_version", DATASET_VERSION)
    .order("sequence_no");
  if (error) throw new Error("Could not load the benchmark results", { cause: error });
  return data.map((row) => {
    const { final, ai, failedDocuments } = storedSubmission.parse(row.submitted);
    return {
      caseCode: row.case_code,
      method: row.method,
      participant: row.participant,
      familiarity: row.familiarity,
      sequenceNo: row.sequence_no,
      humanMs: row.human_ms,
      aiMs: row.ai_ms,
      costUsd: row.cost_usd,
      model: row.model,
      promptVersion: row.prompt_version,
      final,
      ai,
      failedDocuments,
    };
  });
}

export async function nextSequenceNo(participant: string): Promise<number> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("benchmark_trials")
    .select("sequence_no")
    .eq("dataset_version", DATASET_VERSION)
    .eq("participant", participant)
    .order("sequence_no", { ascending: false })
    .limit(1);
  if (error) throw new Error("Could not load the benchmark position", { cause: error });
  return (data[0]?.sequence_no ?? 0) + 1;
}

/** Every saved run of `npm run eval:extraction`, oldest first, so a poor run is not hidden by a newer one. */
export async function listExtractionReports() {
  const directory = path.join(process.cwd(), "benchmark", "results");
  const files = await readdir(directory).catch(() => []);
  const reports = files.filter((name) => /^extraction-.*\.json$/.test(name));
  return parseReports(await Promise.all(reports.map((name) => readFile(path.join(directory, name), "utf8"))));
}
