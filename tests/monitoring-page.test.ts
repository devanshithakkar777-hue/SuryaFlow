import { beforeEach, describe, expect, it, vi } from "vitest";
import { explainWithModel } from "@/modules/monitoring/ai-explanation";
import { createExplanationModel } from "@/modules/monitoring/gemini";
import { assessCase, CONDITION_CODES, type Reason } from "@/modules/monitoring/rules";
import { acknowledgeSchema, monitoringSettingsSchema } from "@/modules/monitoring/schemas";

const create = vi.hoisted(() => vi.fn());
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    interactions = { create };
  },
}));
beforeEach(() => {
  create.mockReset();
});

const today = "2026-12-27";
const base = {
  detail: "x", due_on: null, since: null, note: null, record_kind: "application", record_id: "r1", document_type: null,
  responsible_id: null, responsible_name: null, acknowledged_until: null, acknowledged_note: null, acknowledged_by: null,
} as const;
const assessment = assessCase([{ ...base, kind: "overdue_task", state: "needs_attention", key: "k", due_on: "2026-12-20" } as Reason], {
  applicationId: "a1",
  today,
});
const answer = (text: string) => JSON.stringify({ sentences: [{ text, condition_ids: ["c1"] }] });

describe("Gemini wording", () => {
  it("is not called without a key", async () => {
    expect(createExplanationModel(undefined)).toBeNull();
    expect(createExplanationModel("")).toBeNull();
    expect(await explainWithModel(assessment, today, null)).toMatchObject({ source: "rules", fallbackReason: "not_configured", run: null });
    expect(create).not.toHaveBeenCalled();
  });

  it("asks for structured output, stores nothing and does not retry", async () => {
    create.mockResolvedValue({ status: "completed", output_text: answer("One task on this case is past its due date."),
      usage: { total_input_tokens: 300, total_output_tokens: 40, total_thought_tokens: 10 },
    });
    const result = await explainWithModel(assessment, today, createExplanationModel("key"));
    expect(result).toMatchObject({ source: "ai", text: "One task on this case is past its due date." });
    expect(result.run).toMatchObject({ inputTokens: 300, outputTokens: 50 });
    const [request, options] = create.mock.calls[0];
    expect(request).toMatchObject({ store: false, response_format: { mime_type: "application/json" } });
    expect(options).toMatchObject({ retries: { strategy: "none" } });
  });

  it.each([
    ["the provider fails", () => create.mockRejectedValue(new Error("503")), "unavailable"],
    ["the answer is cut off", () => create.mockResolvedValue({ status: "incomplete", output_text: "{" }), "invalid_output"],
    ["the answer is not JSON", () => create.mockResolvedValue({ status: "completed", output_text: "Sure!" }), "invalid_output"],
    [
      "it promises an outcome",
      () => create.mockResolvedValue({ status: "completed", output_text: answer("The subsidy is guaranteed once the task is done.") }),
      "forbidden_claim",
    ],
  ])("falls back to the rules when %s", async (_name, arrange, fallbackReason) => {
    arrange();
    const result = await explainWithModel(assessment, today, createExplanationModel("key"));
    expect(result).toMatchObject({ source: "rules", fallbackReason });
    expect(result.text).toContain("overdue");
    expect(result.run).not.toBeNull();
  });
});

describe("forms", () => {
  const limits = { inactivityDays: "7", externalWaitDays: "14", documentGraceDays: "0", officialWarningDays: "3" };
  it("accepts limits inside the range and refuses empty, partial or extreme ones", () => {
    expect(monitoringSettingsSchema.parse(limits)).toEqual({
      inactivityDays: 7, externalWaitDays: 14, documentGraceDays: 0, officialWarningDays: 3,
    });
    for (const inactivityDays of ["", "0", "91", "2.5", "-3", "ten"]) {
      expect(monitoringSettingsSchema.safeParse({ ...limits, inactivityDays }).success, inactivityDays).toBe(false);
    }
  });
  it("needs a note and a date to set a reason aside", () => {
    const input = { applicationId: crypto.randomUUID(), conditionKey: "k", note: "Bank closed", lookAgainOn: "2026-12-29" };
    expect(acknowledgeSchema.safeParse(input).success).toBe(true);
    expect(acknowledgeSchema.safeParse({ ...input, note: "  " }).success).toBe(false);
    expect(acknowledgeSchema.safeParse({ ...input, lookAgainOn: "" }).success).toBe(false);
  });
  it("has no duplicate reason codes", () => expect(new Set(CONDITION_CODES).size).toBe(CONDITION_CODES.length));
});
