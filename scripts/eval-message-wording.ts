/**
 * Measures AI wording of customer messages with real Gemini on synthetic facts. It reads no database.
 *
 *   npx tsx --env-file=.env.local scripts/eval-message-wording.ts     about 1 minute
 *
 * It prints how often the wording passed the automatic check, and every message that would be shown,
 * so that a person can judge it. A refused or failed call counts as not shown: staff keep the template.
 */
import { setTimeout } from "node:timers/promises";
import { planWording, wordMessage, WORDING_PROMPT_VERSION } from "@/modules/communications/ai-wording";
import type { ApplicationFacts, MessageFacts } from "@/modules/communications/facts";
import type { MessageCategory } from "@/modules/communications/labels";
import { createGeminiTextModel } from "@/modules/copilot/gemini";

/** Keeps the calls under free-tier limits. */
const CALL_INTERVAL_MS = 6_000;

const base: ApplicationFacts = {
  reference: "SF-0001",
  status: "open",
  stage: { label: "Vendor selected", reachedOn: "2026-12-10", hasEvidence: true, isOfficial: true },
  next: { label: "Customer agreement approved", actor: "customer" },
  installed: null,
  readyToInstall: false,
  documentsMissing: [],
  documentsToReplace: [],
  documentsInReview: [],
  documentsInConflict: [],
};
const CASES: [MessageCategory, Partial<ApplicationFacts>][] = [
  ["progress_update", {}],
  ["progress_update", { documentsMissing: ["Identity proof"], documentsInReview: ["Electricity bill"] }],
  ["progress_update", { status: "on_hold" }],
  ["document_request", { documentsMissing: ["Identity proof", "Electricity bill"] }],
  ["document_replacement", { documentsToReplace: ["Bank proof (cheque, passbook or statement)"] }],
  ["installation_follow_up", { installed: { on: "2026-12-20" } }],
  ["delay_acknowledgement", { next: { label: "Meter installed", actor: "discom" } }],
  ["escalation", {}],
];

async function main() {
  const model = createGeminiTextModel(process.env.GEMINI_API_KEY, process.env.GEMINI_MODEL || undefined);
  let shown = 0;
  for (const [index, [category, changes]] of CASES.entries()) {
    if (index > 0) await setTimeout(CALL_INTERVAL_MS);
    const facts: MessageFacts = {
      customerFirstName: "Asha",
      installerName: "Demo Solar",
      contactPhone: null,
      application: { ...base, ...changes },
    };
    const result = await wordMessage(model, planWording(category, facts)!);
    if (result.failure === "not_configured") throw new Error("Set GEMINI_API_KEY first.");
    if (result.text) shown++;
    const outcome = result.text ? "shown" : `not shown: ${result.problem ?? result.failure}`;
    console.log(`\n--- ${index + 1}. ${category}, ${outcome}, ${result.durationMs} ms\n${result.text ?? ""}`);
  }
  console.log(`\nShown ${shown} of ${CASES.length}. Model ${model.model}, wording ${WORDING_PROMPT_VERSION}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
