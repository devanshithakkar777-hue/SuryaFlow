import { describe, expect, it } from "vitest";
import { keysOf } from "@/modules/applications/labels";
import type { ApplicationDetail } from "@/modules/applications/queries";
import { applicationFacts, firstName, type ApplicationFacts, type MessageFacts } from "@/modules/communications/facts";
import { CATEGORY_LABELS, LANGUAGE_LABELS, languagesFor, MESSAGE_STATUS_LABELS } from "@/modules/communications/labels";
import { checkMessage } from "@/modules/communications/message-check";
import { reviewMessageSchema } from "@/modules/communications/schemas";
import { draftWarnings, renderDraft, suggestedCategory, whyUnavailable } from "@/modules/communications/templates";

const categories = keysOf(CATEGORY_LABELS);
const languages = keysOf(LANGUAGE_LABELS);

const application: ApplicationFacts = {
  reference: "SF-0001",
  status: "open",
  stage: { label: "Customer onboarded", reachedOn: "2026-12-24", hasEvidence: false, isOfficial: false },
  next: { label: "Documents ready", actor: "installer" },
  installed: null,
  readyToInstall: false,
  documentsMissing: ["Identity proof"],
  documentsToReplace: [],
  documentsInReview: ["Electricity bill"],
  documentsInConflict: [],
};
const facts: MessageFacts = {
  customerFirstName: "Asha",
  installerName: "Demo Solar",
  contactPhone: "02692 234567",
  application,
};
const withApplication = (changes: Partial<ApplicationFacts>): MessageFacts => ({
  ...facts,
  application: { ...application, ...changes },
});
const blocks = (text: string, phone: string | null = null) =>
  checkMessage(text, phone).filter((problem) => problem.level === "block").length > 0;

describe("template rendering", () => {
  it("writes a progress update from recorded facts only", () => {
    expect(renderDraft("progress_update", "en", facts)).toBe(
      [
        "Hello Asha,",
        "This is about your rooftop solar application SF-0001 with us.",
        'It is currently recorded as "Customer onboarded", dated 24 December 2026. This update comes from our own records.',
        'The next step on our record is "Documents ready". Our team does this step.',
        "We have received these and our team is checking them:\n- Electricity bill",
        "We still need these documents from you:\n- Identity proof",
        "Our team will update you when the next confirmed status is available.",
        "If you have a question, please call us on 02692 234567.",
        "Demo Solar",
      ].join("\n\n"),
    );
  });

  it("passes its own wording check in every language, state and category", () => {
    const states: Partial<ApplicationFacts>[] = [
      {},
      { status: "on_hold" },
      { status: "completed", next: null, installed: { on: "2026-12-20" } },
      { status: "withdrawn" },
      { status: "closed_by_authority" },
      { documentsToReplace: ["Bank proof (cheque, passbook or statement)"] },
      {
        stage: { label: "Central subsidy requested", reachedOn: null, hasEvidence: true, isOfficial: true },
        next: { label: "Central subsidy received", actor: "government" },
        installed: { on: null },
      },
    ];
    let checked = 0;
    for (const state of states) {
      for (const category of categories) {
        for (const language of languages) {
          const text = renderDraft(category, language, withApplication(state));
          if (text === null) continue;
          checked++;
          const problems = checkMessage(text, facts.contactPhone).filter(
            (problem) => problem.text !== "Fill in or remove every part in square brackets.",
          );
          expect(problems, text).toEqual([]);
          expect(text).not.toMatch(/undefined|null|₹|\bRs\b/);
        }
      }
    }
    expect(checked).toBeGreaterThan(80);
  });

  it("never promises a date for a step someone else does", () => {
    for (const actor of ["discom", "government"] as const) {
      const text = renderDraft("progress_update", "en", withApplication({ next: { label: "Next", actor } }));
      expect(text).toContain("cannot promise a date");
    }
  });

  it("apologises for a slow update without giving a reason", () => {
    const text = renderDraft("delay_acknowledgement", "en", facts)!;
    expect(text).toContain("We are sorry that we did not update you sooner.");
    expect(text).not.toMatch(/because|due to/i);
  });

  it("asks for nothing and says nothing about next steps once the application is closed", () => {
    for (const status of ["completed", "withdrawn", "closed_by_authority"] as const) {
      const text = renderDraft("progress_update", "en", withApplication({ status }));
      expect(text).not.toContain("still need");
      expect(text).not.toContain("next step");
    }
  });
});

describe("escalation", () => {
  it("names nobody by itself, promises nothing and is offered in English only", () => {
    const text = renderDraft("escalation", "en", facts)!;
    expect(text).toContain("[name of the person]");
    expect(text).toContain("cannot promise a date");
    expect(renderDraft("escalation", "hi", facts)).toBeNull();
    expect(renderDraft("escalation", "gu", facts)).toBeNull();
    expect(languagesFor("escalation")).toEqual(["en"]);
    expect(languagesFor("progress_update")).toEqual(["en", "hi", "gu"]);
    expect(draftWarnings("escalation", facts).join()).toMatch(/only after the person you name has agreed/);
    expect(whyUnavailable("escalation", withApplication({ status: "withdrawn" }))).toMatch(/closed/);
  });
});

describe("choosing a message", () => {
  it("offers only what fits the recorded state", () => {
    expect(whyUnavailable("document_request", withApplication({ documentsMissing: [] }))).toMatch(/missing/);
    expect(whyUnavailable("document_replacement", facts)).toMatch(/rejected/);
    expect(whyUnavailable("installation_follow_up", facts)).toMatch(/not recorded/);
    expect(whyUnavailable("installation_schedule", withApplication({ installed: { on: null } }))).toMatch(/already/);
    expect(whyUnavailable("delay_acknowledgement", withApplication({ status: "withdrawn" }))).toMatch(/closed/);
    const enquiry = { ...facts, application: null };
    expect(categories.filter((category) => !whyUnavailable(category, enquiry))).toEqual([
      "information_request",
      "general_follow_up",
    ]);
  });

  it("suggests the message the case needs most", () => {
    expect(suggestedCategory(facts)).toBe("document_request");
    expect(suggestedCategory(withApplication({ documentsToReplace: ["Bank proof"] }))).toBe("document_replacement");
    expect(suggestedCategory(withApplication({ documentsMissing: [] }))).toBe("progress_update");
    expect(suggestedCategory({ ...facts, application: null })).toBe("general_follow_up");
  });

  it("tells staff, not the customer, when a verified document stopped matching our record", () => {
    const conflicted = withApplication({ documentsInConflict: ["Discom bill"] });
    expect(draftWarnings("progress_update", conflicted).join()).toMatch(/no longer matches our record: Discom bill/);
    for (const category of categories) expect(renderDraft(category, "en", conflicted) ?? "").not.toContain("Discom bill");
  });

  it("warns staff about missing context", () => {
    expect(draftWarnings("general_follow_up", { ...facts, contactPhone: null })[0]).toMatch(/No office number/);
    const official = { label: "Vendor selected", reachedOn: null, hasEvidence: false, isOfficial: true };
    expect(draftWarnings("progress_update", withApplication({ stage: official })).join()).toMatch(
      /no evidence attached.*date of the current stage/,
    );
    expect(draftWarnings("installation_schedule", facts).join()).toMatch(/Steps before installation/);
  });
});

describe("context for a message", () => {
  const stage = (id: string, code: string, position: number, official = false) => ({
    id,
    code,
    label: `${code} label`,
    position,
    actor: "installer" as const,
    is_official: official,
    is_skippable: false,
    deadline_note: null,
  });
  const requirement = (type: string, fromCustomer: boolean) => ({
    document_type: type,
    required_for_stage: "ready",
    basis: "internal" as const,
    note: "SECRET requirement note",
    document_types: { label: `${type} label`, from_customer: fromCustomer },
  });
  const detail = {
    reference_no: 7,
    status: "on_hold",
    status_reason: "SECRET reason",
    consumer_number: "12345678901",
    site_address: "SECRET address",
    current_stage_id: "a",
    reasons: ["SECRET attention"],
    tasks: [{ title: "SECRET task", progress_note: "SECRET progress" }],
    events: [{ to_stage_id: "a", occurred_on: "2026-12-24", note: "SECRET note", evidence_document_id: null }],
    documents: [
      { document_type: "bank_proof", status: "rejected", rejection_reason: "SECRET rejection", original_name: "SECRET.pdf", findings: [] },
      {
        document_type: "electricity_bill",
        status: "verified",
        findings: [{ severity: "blocker", status: "open", message: "SECRET finding" }],
      },
    ],
    scheme_versions: {
      scheme_stages: [stage("a", "onboarded", 10), stage("b", "ready", 20), stage("c", "installed", 30)],
      scheme_document_requirements: [
        requirement("bank_proof", true),
        requirement("electricity_bill", true),
        requirement("identity_proof", true),
        requirement("vendor_agreement", false),
      ],
    },
  } as unknown as ApplicationDetail;

  it("picks the customer's own documents and the current stage", () => {
    expect(applicationFacts(detail)).toEqual({
      reference: "SF-0007",
      status: "on_hold",
      stage: { label: "onboarded label", reachedOn: "2026-12-24", hasEvidence: false, isOfficial: false },
      next: { label: "ready label", actor: "installer" },
      installed: null,
      readyToInstall: false,
      documentsMissing: ["identity_proof label"],
      documentsToReplace: ["bank_proof label"],
      documentsInReview: [],
      documentsInConflict: ["electricity_bill label"],
    });
  });

  it("keeps internal notes, reasons, addresses and numbers out of every template", () => {
    const own = { ...facts, application: applicationFacts(detail) };
    expect(JSON.stringify(own)).not.toMatch(/SECRET|12345678901/);
    for (const category of categories) expect(renderDraft(category, "en", own) ?? "").not.toMatch(/SECRET|12345678901/);
  });

  it("uses a first name without its title, and the full name when it is only an initial", () => {
    expect(firstName("Asha Demo Patel")).toBe("Asha");
    expect(firstName(" Shri  Jignesh Parmar")).toBe("Jignesh");
    expect(firstName("K. Patel")).toBe("K. Patel");
    expect(firstName("Dr. A Shah")).toBe("A Shah");
    expect(firstName("Meera")).toBe("Meera");
  });
});

describe("unsafe wording", () => {
  it("blocks promises, guarantees and outcomes we cannot know", () => {
    for (const text of [
      "We guarantee your subsidy.",
      "Your subsidy will be credited by Friday.",
      "Your subsidy has been approved.",
      "You are eligible for the subsidy.",
      "Subsidy of Rs 78000 within 15 days",
      "The money will be credited to your account next week.",
      "आपकी सब्सिडी अगले हफ़्ते मिलेगी।",
      "તમને સબસિડી મળશે.",
      "We would like to visit on [date].",
    ]) {
      expect(blocks(text), text).toBe(true);
    }
  });

  it("allows honest wording", () => {
    for (const text of [
      "We cannot guarantee a subsidy or say when it will be paid.",
      "Your application is currently recorded as awaiting document verification.",
      "Our team will update you when the next confirmed status is available.",
      "We will visit on 28 December 2026 at 10:30.",
    ]) {
      expect(checkMessage(text, null), text).toEqual([]);
    }
  });

  it("warns when a message speaks for an authority", () => {
    expect(checkMessage("The DISCOM has approved your meter.", null)).toEqual([
      { level: "warn", text: expect.stringContaining("evidence") },
    ]);
  });
});

describe("states and input", () => {
  it("has no state that claims delivery", () => {
    expect(Object.keys(MESSAGE_STATUS_LABELS)).toEqual(["reviewed", "copied", "recorded_sent"]);
    expect(Object.values(MESSAGE_STATUS_LABELS).join()).not.toMatch(/deliver|read by/i);
  });

  it("needs a confirmed review and treats Windows line ends as the same text", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const input = {
      customerId: id,
      applicationId: "",
      category: "general_follow_up",
      language: "en",
      draft: "Line one\r\n\r\nLine two",
      body: "A message that is long enough\r\nto save",
    };
    expect(reviewMessageSchema.safeParse(input).success).toBe(false);
    expect(reviewMessageSchema.parse({ ...input, reviewed: "on" })).toMatchObject({
      draft: "Line one\n\nLine two",
      body: "A message that is long enough\nto save",
    });
  });

  it("takes messages in every language whose templates were checked", () => {
    const input = {
      customerId: "00000000-0000-4000-8000-000000000001",
      applicationId: "",
      category: "general_follow_up",
      draft: "Line one",
      body: "A message that is long enough to save",
      reviewed: "on",
    };
    const accepted = languages.filter((language) => reviewMessageSchema.safeParse({ ...input, language }).success);
    expect(accepted).toEqual(["en", "hi", "gu"]);
  });
});
