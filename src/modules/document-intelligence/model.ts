/** What the pipeline needs from any document model, so the provider can be replaced. */
export type DocumentFile = { bytes: Uint8Array; mimeType: string };

export type ModelReply = {
  text: string;
  inputTokens: number;
  /** Includes thinking tokens, which are billed as output. */
  outputTokens: number;
};

export interface DocumentModel {
  provider: string;
  model: string;
  read(file: DocumentFile, signal: AbortSignal): Promise<ModelReply>;
}

export const EXTRACTION_ERRORS = {
  not_configured: "AI reading is not set up on this server. Type the values by hand.",
  key_rejected: "The AI service refused the server's key. Tell the person who manages the server.",
  rate_limited: "The AI service is busy or its limit is used up. Try again in a minute.",
  unavailable: "The AI service could not be reached. Try again in a minute.",
  timeout: "Reading took too long. Try again.",
  request_refused: "The AI service could not accept this file. It may be damaged or locked with a password. Type the values by hand, or upload another copy.",
  invalid_output: "The AI returned an unusable answer twice. Try again or type the values by hand.",
  internal: "Something went wrong while saving the result. Try again.",
} as const;
export type ExtractionErrorCode = keyof typeof EXTRACTION_ERRORS;

export function describeExtractionError(code: string | null): string {
  return EXTRACTION_ERRORS[(code ?? "internal") as ExtractionErrorCode] ?? EXTRACTION_ERRORS.internal;
}

export class ExtractionError extends Error {
  constructor(
    readonly code: ExtractionErrorCode,
    options?: ErrorOptions,
  ) {
    super(EXTRACTION_ERRORS[code], options);
    this.name = "ExtractionError";
  }
}

// Paid-tier list prices in USD per million tokens, from
// https://ai.google.dev/gemini-api/docs/pricing, read on 26-12-2026.
const PRICES: Record<string, { input: number; output: number }> = {
  "gemini-3.5-flash-lite": { input: 0.3, output: 2.5 },
  "gemini-3.1-flash-lite": { input: 0.25, output: 1.5 },
  // Offer price until 31-12-2026. From 01-01-2027 it is 1.50 and 7.50.
  "gemini-3.8-flash": { input: 0.75, output: 3.75 },
};

/** What the call would cost on the paid tier, or null when the price is not known. */
export function estimateCostUsd(model: string, inputTokens: number, outputTokens: number): number | null {
  const price = PRICES[model];
  return price ? (inputTokens * price.input + outputTokens * price.output) / 1_000_000 : null;
}
