/** AI wording of a customer message: what the model is given, and what its answer must survive. */
import { describe, expect, it } from "vitest";
import { keysOf } from "@/modules/applications/labels";
import { findWordingProblem, planWording, wordMessage } from "@/modules/communications/ai-wording";
import type { ApplicationFacts, MessageFacts } from "@/modules/communications/facts";
import { CATEGORY_LABELS } from "@/modules/communications/labels";
import { checkMessage } from "@/modules/communications/message-check";
import type { TextModel } from "@/modules/copilot/model";
import { ExtractionError } from "@/modules/document-intelligence/model";

const application: ApplicationFacts = {
  reference: "SF-0001",
  status: "open",
  stage: { label: "Vendor selected", reachedOn: "2026-12-24", hasEvidence: true, isOfficial: true },
  next: { label: "Feasibility approved by DISCOM", actor: "discom" },
  installed: null,
  readyToInstall: false,
  documentsMissing: ["Identity proof"],
  documentsToReplace: [],
  documentsInReview: ["Electricity bill"],
  documentsInConflict: ["Bank proof"],
};
const facts = (changes: Partial<ApplicationFacts> = {}): MessageFacts => ({
  customerFirstName: "Asha",
  installerName: "Demo Solar",
  contactPhone: "02692 234567",
  application: { ...application, ...changes },
});
const plan = (category: Parameters<typeof planWording>[0] = "progress_update", changes: Partial<ApplicationFacts> = {}) =>
  planWording(category, facts(changes))!;

const good = {
  sentences: [
    { text: 'Your rooftop solar application [CASE_1] with us is recorded as "Vendor selected", dated 24 December 2026.', facts: ["F1", "F2"] },
    { text: 'The next step on our record is "Feasibility approved by DISCOM".', facts: ["F3"] },
    { text: 'Our team is checking your "Electricity bill", and we still need your "Identity proof".', facts: ["F4", "F5"] },
  ],
};
/** The good answer with its last sentence replaced or another one added. */
const adding = (text: string, cited = ["F1", "F2", "F3", "F4", "F5"]) => ({
  sentences: [...good.sentences, { text, facts: cited }],
});

function model(reply: unknown, sent: string[] = []): TextModel {
  return {
    provider: "stand-in",
    model: "stand-in",
    async complete({ instruction, input }) {
      sent.push(instruction + input);
      if (reply instanceof Error) throw reply;
      return { text: typeof reply === "string" ? reply : JSON.stringify(reply), inputTokens: 5, outputTokens: 7 };
    },
  };
}

describe("what the model is given", () => {
  it("never includes the customer, the reference, the phone number or an internal problem", async () => {
    const sent: string[] = [];
    await wordMessage(model(good, sent), plan());
    expect(sent).toHaveLength(1);
    for (const secret of ["Asha", "SF-0001", "02692", "Demo Solar", "Bank proof"]) expect(sent[0]).not.toContain(secret);
  });

  it("is offered only when there are facts to word", () => {
    for (const category of ["information_request", "general_follow_up", "installation_schedule"] as const) {
      expect(planWording(category, facts()), category).toBeNull();
    }
    expect(planWording("progress_update", { ...facts(), application: null })).toBeNull();
    expect(planWording("progress_update", facts({ status: "completed" }))).toBeNull();
    expect(planWording("document_request", facts({ documentsMissing: [] }))).toBeNull();
  });

  it("states each fact in words that pass the check themselves", () => {
    const states: Partial<ApplicationFacts>[] = [
      {}, { status: "on_hold" }, { documentsToReplace: ["Bank proof"] }, { installed: { on: "2026-12-20" } }, { next: null },
    ];
    let checked = 0;
    for (const state of states) {
      for (const category of keysOf(CATEGORY_LABELS)) {
        const each = planWording(category, facts(state));
        if (!each) continue;
        const sentences = each.book.facts.map((fact) => ({ text: fact.text, facts: [fact.id] }));
        // Four sentences at most, so longer lists are checked in parts.
        for (const sentence of sentences) {
          const only = each.book.facts.filter((fact) => fact.id === sentence.facts[0]);
          expect(findWordingProblem({ sentences: [sentence] }, only), sentence.text).toBeNull();
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(40);
  });
});

describe("what comes back", () => {
  it("puts checked wording between the fixed parts, which AI cannot change", async () => {
    const { text, failure } = await wordMessage(model(good), plan());
    expect(failure).toBeNull();
    expect(text).toBe(
      [
        "Hello Asha,",
        'Your rooftop solar application SF-0001 with us is recorded as "Vendor selected", dated 24 December 2026. The next step on our record is "Feasibility approved by DISCOM". Our team is checking your "Electricity bill", and we still need your "Identity proof".',
        "This update comes from our own records.",
        "The electricity company does the next step, so we cannot promise a date.",
        "Our team will update you when the next confirmed status is available.",
        "If you have a question, please call us on 02692 234567.",
        "Demo Solar",
      ].join("\n\n"),
    );
    expect(checkMessage(text!, "02692 234567")).toEqual([]);
  });

  it("refuses anything the facts do not say", () => {
    const { facts: known } = plan().book;
    expect(findWordingProblem(good, known)).toBeNull();
    const invented = [
      "Your subsidy is approved.",
      "You will receive the payment soon.",
      "We guarantee the result.",
      "The government has confirmed your application.",
      "Your application was successful.",
      "This takes two weeks.",
      "This takes about a week.",
      "The next step finishes on 30 December 2026.",
      "Your documents are ready.",
      "The delay is because of the electricity company.",
      'Your "Bank proof" has a problem.',
      "Please call Ramesh.",
      "Call us on 9876543210.",
      "See https://example.com for details.",
      "Your application [CASE_2] is recorded.",
      "Everything is done.",
      "We do not need anything from you.",
      "You must send it immediately.",
    ];
    for (const text of invented) expect(findWordingProblem(adding(text), known), text).not.toBeNull();
  });

  it("refuses wording that loses a fact", () => {
    const { facts: known } = plan().book;
    expect(findWordingProblem({ sentences: good.sentences.slice(0, 2) }, known)).toBe("missing_fact");
    const claimed = { sentences: [good.sentences[0], good.sentences[1], { text: "Our team is checking a document from you.", facts: ["F4", "F5"] }] };
    expect(findWordingProblem(claimed, known)).toBe("missing_fact");
  });

  it("falls back to the template on every failure", async () => {
    const cases: [unknown, string][] = [
      ["not json", "invalid_output"],
      [{ sentences: [] }, "invalid_output"],
      [adding("Your subsidy is approved."), "failed_check"],
      [new ExtractionError("not_configured"), "not_configured"],
      [Object.assign(new Error("busy"), { status: 429 }), "rate_limited"],
      [new Error("down"), "unavailable"],
    ];
    for (const [reply, failure] of cases) {
      expect(await wordMessage(model(reply), plan())).toMatchObject({ text: null, failure });
    }
  });
});
