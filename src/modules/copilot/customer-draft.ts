import "server-only";
import { composerHref, getMessageContext } from "@/modules/communications/queries";
import { draftWarnings, renderDraft, suggestedCategory } from "@/modules/communications/templates";

/** The English template that fits the case, or null when the caller cannot see it. Nothing is saved or sent. */
export async function loadCustomerDraft(applicationId: string) {
  const context = await getMessageContext({ applicationId });
  if (!context) return null;
  const category = suggestedCategory(context.facts);
  const text = renderDraft(category, "en", context.facts);
  if (text === null) return null;
  return {
    text,
    warnings: draftWarnings(category, context.facts),
    href: composerHref({ applicationId, category, language: "en" }),
  };
}
