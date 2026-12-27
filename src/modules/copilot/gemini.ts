import { GoogleGenAI } from "@google/genai";
import { DEFAULT_GEMINI_MODEL } from "@/modules/document-intelligence/gemini";
import { ExtractionError } from "@/modules/document-intelligence/model";
import type { TextModel } from "./model";

export function createGeminiTextModel(apiKey: string | undefined, model = DEFAULT_GEMINI_MODEL): TextModel {
  return {
    provider: "gemini",
    model,
    async complete({ instruction, input, schema }, signal) {
      if (!apiKey) throw new ExtractionError("not_configured");
      const interaction = await new GoogleGenAI({ apiKey }).interactions.create(
        {
          model,
          store: false,
          system_instruction: instruction,
          input: [{ type: "text", text: input }],
          generation_config: { thinking_level: "low", max_output_tokens: 2048 },
          response_format: { type: "text", mime_type: "application/json", schema },
        },
        // Someone is waiting, and the facts can be shown without the model.
        { signal, retries: { strategy: "none" } },
      );
      return {
        text: interaction.status === "completed" ? (interaction.output_text ?? "") : "",
        inputTokens: interaction.usage?.total_input_tokens ?? 0,
        outputTokens: (interaction.usage?.total_output_tokens ?? 0) + (interaction.usage?.total_thought_tokens ?? 0),
      };
    },
  };
}
