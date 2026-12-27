import { GoogleGenAI } from "@google/genai";
import { DEFAULT_GEMINI_MODEL } from "@/modules/document-intelligence/gemini";
import { ANSWER_FORMAT, type ExplanationModel } from "./ai-explanation";

/** Null when the server has no key, so the built explanation is used without a call. */
export function createExplanationModel(apiKey: string | undefined, model = DEFAULT_GEMINI_MODEL): ExplanationModel | null {
  if (!apiKey) return null;
  return {
    provider: "gemini",
    model,
    async complete(system, input, signal) {
      const interaction = await new GoogleGenAI({ apiKey }).interactions.create(
        {
          model,
          store: false,
          system_instruction: system,
          input: [{ type: "text", text: input }],
          generation_config: { thinking_level: "low", max_output_tokens: 2048 },
          response_format: { type: "text", mime_type: "application/json", schema: ANSWER_FORMAT },
        },
        // Someone is waiting, and the built explanation is ready.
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
