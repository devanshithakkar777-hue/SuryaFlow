import { GoogleGenAI } from "@google/genai";
import { ExtractionError, type DocumentModel } from "./model";
import { RESPONSE_SCHEMA, SYSTEM_INSTRUCTION, USER_INSTRUCTION } from "./prompt";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export function createGeminiModel(apiKey: string | undefined, model = DEFAULT_GEMINI_MODEL): DocumentModel {
  return {
    provider: "gemini",
    model,
    async read(file, signal) {
      if (!apiKey) throw new ExtractionError("not_configured");
      const data = Buffer.from(file.bytes).toString("base64");
      const interaction = await new GoogleGenAI({ apiKey }).interactions.create(
        {
          model,
          store: false,
          system_instruction: SYSTEM_INSTRUCTION,
          input: [
            file.mimeType === "application/pdf"
              ? { type: "document", data, mime_type: file.mimeType }
              : { type: "image", data, mime_type: file.mimeType },
            { type: "text", text: USER_INSTRUCTION },
          ],
          generation_config: { thinking_level: "low", max_output_tokens: 8192 },
          response_format: { type: "text", mime_type: "application/json", schema: RESPONSE_SCHEMA },
        },
        // The pipeline retries, so that every attempt is counted in the recorded time.
        { signal, retries: { strategy: "none" } },
      );
      return {
        // Anything but a complete answer is treated as unusable output by the pipeline.
        text: interaction.status === "completed" ? (interaction.output_text ?? "") : "",
        inputTokens: interaction.usage?.total_input_tokens ?? 0,
        outputTokens: (interaction.usage?.total_output_tokens ?? 0) + (interaction.usage?.total_thought_tokens ?? 0),
      };
    },
  };
}
