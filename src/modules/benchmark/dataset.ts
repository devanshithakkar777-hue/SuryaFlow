import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { EXTRACTABLE_TYPES } from "@/modules/document-intelligence/extraction-contract";

/** Server only: holds the answers, so it must never be sent to the browser before a trial ends. */
const caseSchema = z.object({
  code: z.string(),
  pair: z.number(),
  quality: z.enum(["clean", "scan", "photo"]),
  record: z.object({
    customerName: z.string(),
    consumerNumber: z.string(),
    utilityCode: z.string(),
    utilityName: z.string(),
    sitePincode: z.string(),
  }),
  documents: z.array(
    z.object({
      type: z.enum(EXTRACTABLE_TYPES),
      file: z.string(),
      // null when the wrong kind of document was uploaded, so there is nothing to transcribe.
      fields: z.record(z.string(), z.string().nullable()).nullable(),
    }),
  ),
  findings: z.array(z.string()),
});
const datasetSchema = z.object({
  version: z.string(),
  referenceDate: z.string(),
  cases: z.array(caseSchema),
  demo: z.array(caseSchema),
});
export type BenchmarkCase = z.infer<typeof caseSchema>;
export type Dataset = z.infer<typeof datasetSchema>;

export const DATASET_VERSION = "v1";
const DIRECTORY = path.join(process.cwd(), "benchmark", DATASET_VERSION);
let cached: Promise<Dataset> | undefined;

export function loadDataset(): Promise<Dataset> {
  cached ??= readFile(path.join(DIRECTORY, "ground-truth.json"), "utf8").then((text) =>
    datasetSchema.parse(JSON.parse(text)),
  );
  return cached;
}

/** Reads a file by its path in the dataset, never by a path from a request. */
export async function readCaseFile(file: string): Promise<{ bytes: Uint8Array; mimeType: string }> {
  return {
    bytes: await readFile(path.join(DIRECTORY, file)),
    mimeType: file.endsWith(".pdf") ? "application/pdf" : "image/jpeg",
  };
}
