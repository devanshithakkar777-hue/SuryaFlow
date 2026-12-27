export type AiRefusal = "daily_limit" | "too_fast";

/** What to tell the person. `instead` says how to go on without AI. */
export function describeRefusal(refusal: AiRefusal | "not_counted", instead: string): string {
  switch (refusal) {
    case "daily_limit":
      return `Your company has used up today's AI limit. It starts again at midnight. ${instead}`;
    case "too_fast":
      return `That was a lot in a few minutes. Try again in five minutes. ${instead}`;
    case "not_counted":
      return `AI is not available right now. ${instead}`;
  }
}
