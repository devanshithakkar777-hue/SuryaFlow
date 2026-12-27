import { z } from "zod";
import { INTENT_NAMES } from "./intents";

export const MAX_QUESTION_LENGTH = 300;

/** Everything the browser may send. Ids are looked up as the signed-in member, never trusted. */
export const copilotRequestSchema = z.strictObject({
  question: z.string().trim().min(2, "Type a question.").max(MAX_QUESTION_LENGTH, `Use up to ${MAX_QUESTION_LENGTH} characters.`),
  /** Set when a suggested question or a listed match was clicked, so nothing needs to be recognised. */
  intent: z.enum(INTENT_NAMES).optional(),
  /** The case or customer picked from a list of matches. */
  subjectId: z.uuid().optional(),
  /** The application page that is open. */
  applicationId: z.uuid().optional(),
});
export type CopilotRequest = z.infer<typeof copilotRequestSchema>;
