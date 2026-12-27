import type { ExtractionErrorCode } from "@/modules/document-intelligence/model";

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

/** Why the AI must not be called for a question at all. */
export type AiPause = "daily_limit" | "not_counted";
export type ModelFailure = ExtractionErrorCode | "failed_check" | AiPause;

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
  daily_limit: "Your company has used up today's AI limit.",
  not_counted: "AI is not available right now.",
  failed_check: "The AI summary did not match the records, so it is not shown.",
};
