import { ExtractionError, type ExtractionErrorCode } from "@/modules/document-intelligence/model";

export type TextReply = { text: string; inputTokens: number; outputTokens: number };

/** What the copilot needs from any language model: text in, JSON out. It is given no tools. */
export interface TextModel {
  provider: string;
  model: string;
  complete(
    request: { instruction: string; input: string; schema: Record<string, unknown> },
    signal: AbortSignal,
  ): Promise<TextReply>;
}

/** Sends one request and returns parsed JSON of unknown shape. */
export type AskModel = (instruction: string, input: string, schema: Record<string, unknown>) => Promise<unknown>;

export type ModelFailure = ExtractionErrorCode | "failed_check";

/** Why there is no summary. The facts below it are complete either way. */
export const NO_SUMMARY: Record<ModelFailure, string> = {
  not_configured: "AI summaries are not set up on this server.",
  key_rejected: "The AI service refused the server's key.",
  rate_limited: "The AI service is busy or its limit is used up.",
  unavailable: "The AI service could not be reached.",
  timeout: "The AI service took too long.",
  request_refused: "The AI service did not accept the request.",
  invalid_output: "The AI service returned an unusable summary.",
  internal: "The AI summary could not be made.",
  failed_check: "The AI summary did not match the records, so it is not shown.",
};

/** Turns anything a provider can throw into one of our codes. */
export function modelFailure(error: unknown, signal: AbortSignal): ModelFailure {
  if (error instanceof ExtractionError) return error.code;
  if (signal.aborted) return "timeout";
  const { status, body } = (error ?? {}) as { status?: unknown; body?: unknown };
  if (status === 401 || status === 403) return "key_rejected";
  if (status === 429) return "rate_limited";
  // Gemini reports an invalid key as 400, and says so only in the response body.
  if (status === 400 && /API_KEY_INVALID/.test(String(body))) return "key_rejected";
  if (typeof status === "number" && status >= 400 && status < 500) return "request_refused";
  return "unavailable";
}
