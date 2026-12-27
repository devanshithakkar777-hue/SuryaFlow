/** How the copilot route treats the AI limits. The limits themselves are tested in the database. */
import { beforeEach, expect, it, vi } from "vitest";

const { claimAiUse, answerQuestion } = vi.hoisted(() => ({ claimAiUse: vi.fn(), answerQuestion: vi.fn() }));
vi.mock("next/server", () => ({ after: () => undefined }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/modules/identity/session", () => ({ getMember: async () => ({ id: "member", role: "coordinator" }) }));
vi.mock("@/modules/ai-history/limits", () => ({ claimAiUse }));
vi.mock("@/modules/copilot/history", () => ({ recordCalls: vi.fn() }));
vi.mock("@/modules/copilot/customer-draft", () => ({ loadCustomerDraft: vi.fn() }));
vi.mock("@/modules/copilot/answer", () => ({ answerQuestion }));

import { POST } from "@/app/api/copilot/route";

const post = () =>
  POST(new Request("http://localhost/api/copilot", { method: "POST", body: JSON.stringify({ question: "Which tasks are overdue?" }) }));

beforeEach(() => {
  answerQuestion.mockReset().mockResolvedValue({ status: "not_found", message: "" });
});

it.each([null, "daily_limit", "not_counted"])("answers, and passes on why the AI must rest: %s", async (refusal) => {
  claimAiUse.mockResolvedValue(refusal);
  expect((await post()).status).toBe(200);
  expect(answerQuestion.mock.calls[0][0]).toMatchObject({ aiPause: refusal });
});

it("refuses too many questions at once without reading anything", async () => {
  claimAiUse.mockResolvedValue("too_fast");
  const response = await post();
  expect(response.status).toBe(429);
  expect((await response.json()).error).toContain("five minutes");
  expect(answerQuestion).not.toHaveBeenCalled();
});
