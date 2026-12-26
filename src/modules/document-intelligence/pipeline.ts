import { modelExtractionSchema, toStoredExtraction } from "./extraction-contract";
import { estimateCostUsd, ExtractionError, type DocumentFile, type DocumentModel } from "./model";

const TIMEOUT_MS = 60_000;
const RETRY_DELAYS_MS = [1_500, 5_000];
const MAX_INVALID_ANSWERS = 2;

export type ExtractionUsage = {
  inputTokens: number;
  outputTokens: number;
  costUsd: number | null;
  attempts: number;
  durationMs: number;
};
export type ExtractionOutcome =
  | ({ ok: true; usage: ExtractionUsage } & ReturnType<typeof toStoredExtraction>)
  | { ok: false; usage: ExtractionUsage; error: ExtractionError };

function parseAnswer(text: string) {
  try {
    return modelExtractionSchema.safeParse(JSON.parse(text)).data ?? null;
  } catch {
    return null;
  }
}

/** Turns anything a provider can throw into one of our codes. */
/** Maps any provider failure to a known code. Also used by other AI features. */
export function classify(error: unknown, signal: AbortSignal): ExtractionError {
  if (error instanceof ExtractionError) return error;
  if (signal.aborted) return new ExtractionError("timeout", { cause: error });
  const { status, body } = (error ?? {}) as { status?: unknown; body?: unknown };
  if (status === 401 || status === 403) return new ExtractionError("key_rejected", { cause: error });
  if (status === 429) return new ExtractionError("rate_limited", { cause: error });
  // Gemini reports an invalid key as 400, and says so only in the response body.
  if (status === 400 && /API_KEY_INVALID/.test(String(body))) return new ExtractionError("key_rejected", { cause: error });
  if (typeof status === "number" && status >= 400 && status < 500) {
    return new ExtractionError("request_refused", { cause: error });
  }
  return new ExtractionError("unavailable", { cause: error });
}

/**
 * Reads one document: call the model, validate the answer, retry what is worth retrying.
 * It never throws and never returns partly valid data.
 */
export async function extractDocument(
  model: DocumentModel,
  file: DocumentFile,
  options: { timeoutMs?: number; retryDelaysMs?: readonly number[] } = {},
): Promise<ExtractionOutcome> {
  const { timeoutMs = TIMEOUT_MS, retryDelaysMs = RETRY_DELAYS_MS } = options;
  // One time limit for all attempts, so a person never waits longer than this.
  const signal = AbortSignal.timeout(timeoutMs);
  const startedAt = performance.now();
  let inputTokens = 0;
  let outputTokens = 0;
  let attempts = 0;
  let invalidAnswers = 0;
  let failures = 0;
  const usage = (): ExtractionUsage => ({
    inputTokens,
    outputTokens,
    costUsd: estimateCostUsd(model.model, inputTokens, outputTokens),
    attempts,
    durationMs: Math.round(performance.now() - startedAt),
  });

  for (;;) {
    attempts += 1;
    try {
      const reply = await model.read(file, signal);
      inputTokens += reply.inputTokens;
      outputTokens += reply.outputTokens;
      const answer = parseAnswer(reply.text);
      if (answer) return { ok: true, usage: usage(), ...toStoredExtraction(answer) };
      invalidAnswers += 1;
      if (invalidAnswers >= MAX_INVALID_ANSWERS) throw new ExtractionError("invalid_output");
    } catch (cause) {
      const error = classify(cause, signal);
      const delay = retryDelaysMs[failures];
      const worthRetrying = error.code === "rate_limited" || error.code === "unavailable";
      if (!worthRetrying || delay === undefined) return { ok: false, usage: usage(), error };
      failures += 1;
      await new Promise((resolve) => setTimeout(resolve, delay));
      if (signal.aborted) return { ok: false, usage: usage(), error: new ExtractionError("timeout") };
    }
  }
}
