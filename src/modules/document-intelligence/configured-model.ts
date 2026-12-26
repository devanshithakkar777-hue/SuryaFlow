import "server-only";
import { createGeminiModel } from "./gemini";
import type { DocumentModel } from "./model";

/** The one place that chooses the provider. */
export function configuredModel(): DocumentModel {
  return createGeminiModel(process.env.GEMINI_API_KEY, process.env.GEMINI_MODEL || undefined);
}
