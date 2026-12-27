import { describe, expect, it } from "vitest";
import { explainWithModel, explanationFacts, type ExplanationModel } from "@/modules/monitoring/ai-explanation";
import { explain } from "@/modules/monitoring/explanation";
import { assessCase, type Reason } from "@/modules/monitoring/rules";

const today = "2026-12-27";
const reason = (values: Partial<Reason> & Pick<Reason, "kind">): Reason => ({
  state: "needs_attention", key: values.kind, detail: "Private title", due_on: null, since: null, note: null,
  record_kind: "application", record_id: "r1", document_type: null, responsible_id: null, responsible_name: null,
  acknowledged_until: null, acknowledged_note: null, acknowledged_by: null, ...values,
});
const rejected = reason({
  kind: "rejected_document", state: "blocked", detail: "Bank proof", note: "Name of Private Person differs",
  document_type: "bank_proof", record_kind: "document", since: "2026-12-24T08:00:00Z",
});
const overdue = reason({ kind: "overdue_task", due_on: "2026-12-20", since: "2026-12-20", record_kind: "task", responsible_name: "Private Name" });
const assess = (...reasons: Reason[]) => assessCase(reasons, { applicationId: "a1", today });
const both = assess(rejected, overdue);

const answers = (value: unknown): ExplanationModel => ({
  provider: "test", model: "stub",
  complete: async () => ({ text: typeof value === "string" ? value : JSON.stringify(value), inputTokens: 10, outputTokens: 5 }),
});
const say = (text: string, ...ids: string[]) => answers({ sentences: [{ text, condition_ids: ids }] });

describe("assessment", () => {
  it("is blocked if any reason blocks, and otherwise needs attention or is on track", () => {
    expect(both.state).toBe("blocked");
    expect(assess(overdue).state).toBe("needs_attention");
    expect(assess()).toEqual({ state: "on_track", conditions: [], nextAction: null, allAcknowledged: false });
  });

  it("recommends the action for the most urgent reason nobody has set aside", () => {
    expect(both.nextAction?.code).toBe("request_replacement");
    const seen = { ...rejected, acknowledged_until: "2026-12-30", acknowledged_note: "Bank closed", acknowledged_by: "A" };
    expect(assess(seen, overdue)).toMatchObject({ state: "blocked", allAcknowledged: false, nextAction: { code: "finish_task" } });
    expect(assess(seen)).toMatchObject({ allAcknowledged: true, nextAction: null });
  });

  it("keeps the record behind each reason and separates official limits from our own rules", () => {
    const [document, limit] = assess(rejected, reason({ kind: "official_deadline", due_on: "2026-12-26" })).conditions;
    expect(document).toMatchObject({ record: { kind: "document", id: "r1" }, basis: "internal" });
    expect(limit).toMatchObject({ label: "Official limit passed", basis: "official" });
  });
});

it("keeps short names in capitals inside an action", () => {
  const action = (detail: string) => assess(reason({ kind: "missing_document", detail })).nextAction?.label;
  expect(action("DCR certificate")).toBe("Request the DCR certificate");
  expect(action("Bank proof")).toBe("Request the bank proof");
});

describe("built explanation", () => {
  it("counts a document with two problems once", () => {
    const problem = (key: string) =>
      reason({ kind: "document_conflict", state: "blocked", key, record_kind: "document", record_id: "d1" });
    expect(explain(assess(problem("a"), problem("b")))).toContain("one verified document no longer matches");
  });
});

describe("AI explanation", () => {
  it("sends no names, titles or notes to the model", () => {
    const sent = JSON.stringify(explanationFacts(both, today));
    expect(sent).not.toMatch(/Private/);
    expect(sent).toContain("bank proof");
  });

  it("uses an answer that cites its reasons and adds nothing", async () => {
    const text = "Our staff rejected the bank proof 3 days ago and a task due 20 Dec 2026 is still unfinished.";
    expect(await explainWithModel(both, today, say(text, "c1", "c2"))).toMatchObject({ text, source: "ai", fallbackReason: null });
  });

  it.each([
    ["an unknown reason", say("A task is overdue and needs work.", "c1", "c9"), "unknown_condition"],
    ["a missing blocking reason", say("A task is past its due date.", "c2"), "blocking_condition_left_out"],
    ["an invented number", say("The bank proof was rejected 12 days ago.", "c1"), "unsupported_number"],
    ["an invented number in words", say("The bank proof was rejected five days ago.", "c1"), "unsupported_number"],
    ["an invented date", say("Replace the bank proof by 5 January.", "c1"), "unsupported_date"],
    ["a claim of approval", say("Replace the bank proof to get the case approved.", "c1"), "forbidden_claim"],
    ["a promise", say("Once the bank proof is replaced the money will arrive.", "c1"), "forbidden_claim"],
    ["an official rejection", say("The DISCOM rejected the bank proof.", "c1"), "forbidden_claim"],
    ["extra fields", answers({ sentences: [{ text: "The bank proof was rejected.", condition_ids: ["c1"] }], status: "closed" }), "invalid_output"],
    ["text that is not JSON", answers("The bank proof was rejected."), "invalid_output"],
  ])("falls back on %s", async (_name, model, fallbackReason) => {
    expect(await explainWithModel(both, today, model)).toMatchObject({ text: explain(both), source: "rules", fallbackReason });
  });

  it("falls back when the model fails, hangs or is not set up", async () => {
    const failing: ExplanationModel = { ...answers(""), complete: async () => { throw new Error("down"); } };
    const hanging: ExplanationModel = { ...answers(""), complete: () => new Promise(() => {}) };
    expect((await explainWithModel(both, today, failing)).fallbackReason).toBe("unavailable");
    expect((await explainWithModel(both, today, hanging, 20)).fallbackReason).toBe("timeout");
    expect(await explainWithModel(both, today, null)).toMatchObject({ source: "rules", text: explain(both) });
  });
});
