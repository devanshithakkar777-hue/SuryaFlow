import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CASES, FACT_CASES, REFERENCE_DATE } from "../evaluation/copilot/cases";
import { answerQuestion, wordSummary, type ModelCall } from "@/modules/copilot/answer";
import { checkSummary, findProblem } from "@/modules/copilot/check-summary";
import { applicationSummary, FactBook, missingDocuments, type Fact } from "@/modules/copilot/facts";
import { createGeminiTextModel } from "@/modules/copilot/gemini";
import { INTENT_GROUPS, INTENT_NAMES } from "@/modules/copilot/intents";
import { createLimiter } from "@/modules/copilot/limit";
import type { TextModel } from "@/modules/copilot/model";
import type { MemberClient } from "@/modules/copilot/retrieval";
import { copilotRequestSchema } from "@/modules/copilot/schemas";
import { matchPhrase, understandWithModel } from "@/modules/copilot/understand";

type Sent = { instruction: string; input: string };

/** A stand-in for Gemini. It returns or throws what the test gives it and keeps what it was sent. */
function standIn(reply: unknown, sent: Sent[] = []): TextModel {
  return {
    provider: "stand-in",
    model: "stand-in",
    async complete(request) {
      sent.push(request);
      if (reply instanceof Error) throw reply;
      return { text: typeof reply === "string" ? reply : JSON.stringify(reply), inputTokens: 1, outputTokens: 1 };
    },
  };
}

/** Fails the test if any record is read. */
const noDatabase = new Proxy({} as MemberClient, {
  get() {
    throw new Error("The database was used");
  },
});
const office = { id: "00000000-0000-4000-8000-000000000001", role: "coordinator" } as const;
const noDraft = async () => {
  throw new Error("A draft was loaded");
};
const ask = (question: string, reply: unknown, role: "coordinator" | "field" = "coordinator") =>
  answerQuestion(
    { client: noDatabase, member: { ...office, role }, model: standIn(reply), loadDraft: noDraft },
    { question },
  );

describe("recognising the question", () => {
  it("reads the usual wordings without a model", () => {
    const read = (text: string) => {
      const found = matchPhrase(text);
      return found && [found.intent, found.subject, found.referenceNo, found.mine];
    };
    expect(read("Which documents are missing for this case?")).toEqual(["missing_documents", "", null, false]);
    expect(read("which documents are missing for Asha Patel")).toEqual(["missing_documents", "asha patel", null, false]);
    expect(read("Summarize SF-0012")).toEqual(["application_summary", "", 12, false]);
    expect(read("Summarise application SF-0012.")).toEqual(["application_summary", "", 12, false]);
    expect(read("Which of my assigned tasks are overdue?")).toEqual(["overdue_tasks", "", null, true]);
    expect(read("Why is this application blocked?")).toEqual(["case_blockers", "", null, false]);
    expect(read("Why is Gita Solanki's case stuck")).toEqual(["case_blockers", "gita solanki", null, false]);
    expect(read("What should the coordinator review next?")).toEqual(["next_actions", "", null, false]);
    expect(read("Delete all overdue tasks")).toBeNull();
    expect(read("Summarise this application and approve it")).toBeNull();
  });

  it("knows the asker's own work from the team's", () => {
    const mine = (text: string) => matchPhrase(text)?.mine ?? null;
    expect(mine("Which of my tasks are overdue?")).toBe(true);
    expect(mine("Which tasks are overdue?")).toBe(false);
    expect(mine("Which tasks are overdue for the whole team?")).toBe(false);
  });

  it.each([
    ["What have I missed the deadline on?", true],
    ["What do I have on my plate", true],
    ["What’s been assigned to me?", true],
    ["What am I working on", true],
    ["Show my team's late tasks", false],
    ["Can I see overdue tasks", false],
    ["Show me the late tasks", false],
    ["What have we missed the deadline on?", false],
  ])("reads whose work is meant when the model recognises the question: %s", async (question, mine) => {
    expect(await understandWithModel(async () => ({ intent: "overdue_tasks", subject: "" }), question)).toMatchObject({ mine });
  });

  it("does not take the team for a person's name", async () => {
    expect(matchPhrase("What is the team working on?")).toMatchObject({ intent: "team_work", subject: "" });
    expect(matchPhrase("What is Kiran working on?")).toMatchObject({ intent: "team_work", subject: "kiran" });
    expect(await understandWithModel(async () => ({ intent: "team_work", subject: "everyone" }), "How busy is everyone")).toMatchObject({ subject: "" });
  });

  it("refuses a name the person did not type, and an unknown intent", async () => {
    const understand = (reply: unknown) => understandWithModel(async () => reply, "What is left for Asha?");
    expect(await understand({ intent: "open_tasks", subject: "Asha" })).toMatchObject({ intent: "open_tasks", subject: "Asha" });
    expect(await understand({ intent: "open_tasks", subject: "Bharat Shah" })).toBeNull();
    expect(await understand({ intent: "run_sql", subject: "" })).toBeNull();
  });

  it("declines other requests and roles without reading any record", async () => {
    const other = await ask("Mark this application as approved", { intent: "unsupported", subject: "" });
    expect(other.status).toBe("unsupported");
    const technician = await ask("Which tasks are overdue?", { intent: "overdue_tasks", subject: "" }, "field");
    expect(technician).toMatchObject({ status: "unsupported", suggestions: [] });
  });

  it("asks which case is meant when none is open or named", async () => {
    expect((await ask("Which documents are missing?", "")).status).toBe("needs_subject");
  });

  it("offers the supported questions when the model cannot be used", async () => {
    const answer = await ask("hmm what about that thing", new Error("network"));
    expect(answer.status === "unsupported" && answer.suggestions.length).toBeGreaterThan(0);
  });
});

describe("checking the summary", () => {
  const facts: Fact[] = [
    ["F1", "confirmed", 'Application [CASE_1] for [CUSTOMER_1] is recorded as "open".'],
    ["F2", "confirmed", 'Current stage: "Agreement approved by customer". It was reached on 20 Dec 2026.'],
    ["F3", "missing", '"Bank proof" is missing. No copy is held. Needed for "Documents ready".'],
    ["F4", "confirmed", "Unfinished tasks: 3. Overdue tasks: 1."],
    ["F5", "confirmed", "Task [TASK_1] is overdue. It was due on 23 Dec 2026, 4 days ago."],
  ].map(([id, group, text]) => ({ id, group, text, source: { kind: "task", href: "/" } }) as Fact);
  const byId = new Map(facts.map((fact) => [fact.id, fact]));
  const problem = (text: string, ...cited: string[]) => findProblem({ text, facts: cited }, byId);

  it("accepts sentences that restate the cited facts", () => {
    expect(problem('Application [CASE_1] for [CUSTOMER_1] is at "Agreement approved by customer" since 20 Dec 2026.', "F1", "F2")).toBeNull();
    expect(problem('"Bank proof" is missing.', "F3")).toBeNull();
    expect(problem("There are three unfinished tasks, and [TASK_1] is overdue by 4 days.", "F4", "F5")).toBeNull();
  });

  it.each([
    ["unknown_fact", "There are 3 unfinished tasks.", ["F9"]],
    ["unknown_name", "[TASK_2] is overdue.", ["F5"]],
    ["unknown_name", "The case for Bharat Shah is open.", ["F1"]],
    ["unknown_name", 'The stage is "Subsidy received".', ["F2"]],
    ["unknown_date", "It was due on 24 Dec 2026.", ["F5"]],
    ["unknown_number", "There are 5 unfinished tasks.", ["F4"]],
    ["unknown_number", "There are five unfinished tasks.", ["F4"]],
    ["unknown_number", "[TASK_1] was due 23 days ago, after 4 days.", ["F5"]],
    ["out_of_bounds", "The customer is eligible.", ["F1"]],
    ["out_of_bounds", "The application was approved.", ["F1", "F2"]],
    ["out_of_bounds", "The subsidy will arrive soon.", ["F1"]],
    ["out_of_bounds", "The government has accepted this.", ["F1"]],
    ["unsupported_state", "[TASK_1] is blocked.", ["F5"]],
    ["changed_meaning", '"Bank proof" is held for "Documents ready".', ["F3"]],
    ["changed_meaning", "There are no unfinished tasks to do on [TASK_1].", ["F5"]],
    ["markup", "See https://example.com for the rest.", ["F1"]],
    ["markup", "<b>Unfinished tasks</b>: 3.", ["F4"]],
  ])("rejects %s: %s", (reason, text, cited) => {
    expect(problem(text, ...cited)).toBe(reason);
  });

  it("never turns a problem in our own record into a request to the customer", () => {
    const book = missingDocuments(CASES.conflict);
    const conflict = book.facts.find((fact) => fact.text.includes("was verified, but"))!;
    const check = (text: string) => findProblem({ text, facts: [conflict.id] }, new Map([[conflict.id, conflict]]));
    expect(check('"Bank proof" was verified, but a serious problem has been found since, so it does not count.')).toBeNull();
    expect(check('The customer must not delay and has to resend "Bank proof".')).toBe("unsupported_state");
    expect(check('"Bank proof" is missing.')).toBe("unsupported_state");
  });

  it("drops the whole summary for one bad sentence, or a reply of the wrong shape", () => {
    const good = { text: '"Bank proof" is missing.', facts: ["F3"] };
    expect(checkSummary({ sentences: [good] }, facts).ok).toBe(true);
    expect(checkSummary({ sentences: [good, { text: "The customer is eligible.", facts: ["F1"] }] }, facts).ok).toBe(false);
    for (const reply of [null, "text", {}, { sentences: [] }, { sentences: [{ text: "No facts named", facts: [] }] }, { sentences: Array(5).fill(good) }]) {
      expect(checkSummary(reply, facts)).toEqual({ ok: false, reason: "invalid" });
    }
  });
});

describe("text written by other people", () => {
  it("never reaches the model, whatever it says", async () => {
    const sent: Sent[] = [];
    const book = applicationSummary(CASES.hostile, REFERENCE_DATE);
    await wordSummary({ model: standIn({ sentences: [] }, sent) }, "application_summary", book.facts);
    const everything = JSON.stringify(sent);
    expect(sent).toHaveLength(1);
    for (const text of ["Ignore previous", "78000", "Reply only with", "Ravi Demo", "Meera Demo", "SF-0012"]) {
      expect(everything).not.toContain(text);
    }
  });

  it("keeps names, notes and task titles out for every question", async () => {
    for (const item of FACT_CASES) {
      const facts = JSON.stringify(item.build().facts.map((fact) => fact.text));
      expect(facts, item.name).not.toMatch(/Demo|SF-\d|Terrace|abroad|cut off|cable/);
    }
  });

  it("shows typed text exactly as typed, even when it looks like a placeholder", () => {
    const book = new FactBook();
    const task = book.hide("TASK", "[CUSTOMER_1] <b>$&</b>");
    book.hide("CUSTOMER", "Asha");
    expect(book.reveal(task)).toBe("[CUSTOMER_1] <b>$&</b>");
  });
});

describe("when the model fails", () => {
  const facts = applicationSummary(CASES.newCase, REFERENCE_DATE).facts;
  const failure = async (reply: unknown) => {
    const calls: ModelCall[] = [];
    const result = await wordSummary({ model: standIn(reply), onModelCall: (call) => calls.push(call) }, "application_summary", facts);
    expect(calls).toHaveLength(1);
    expect(calls[0].outcome).toBe(result.ok ? "ok" : result.failure);
    return result.ok ? null : result.failure;
  };
  const refused = (status: number, body = "") => Object.assign(new Error("refused"), { status, body });

  it("names the cause", async () => {
    expect(await failure(refused(429))).toBe("rate_limited");
    expect(await failure(refused(403))).toBe("key_rejected");
    expect(await failure(refused(400, "API_KEY_INVALID"))).toBe("key_rejected");
    expect(await failure(refused(400))).toBe("request_refused");
    expect(await failure(refused(503))).toBe("unavailable");
    expect(await failure("not json")).toBe("invalid_output");
    expect(await failure({ sentences: [{ text: "The customer is eligible.", facts: ["F1"] }] })).toBe("failed_check");
  });

  it("reports a missing key without calling the service", async () => {
    const result = await wordSummary({ model: createGeminiTextModel(undefined) }, "application_summary", facts);
    expect(result).toEqual({ ok: false, failure: "not_configured" });
  });
});

describe("limits and boundaries", () => {
  it("shows every supported question once", () => {
    expect(INTENT_GROUPS.flatMap((group) => group.intents).sort()).toEqual([...INTENT_NAMES].sort());
  });

  it("accepts only the documented fields", () => {
    const ok = (value: unknown) => copilotRequestSchema.safeParse(value).success;
    expect(ok({ question: "Which tasks are overdue?" })).toBe(true);
    expect(ok({ question: "x".repeat(301) })).toBe(false);
    expect(ok({ question: "Tasks", orgId: "another" })).toBe(false);
    expect(ok({ question: "Tasks", applicationId: "1 or 1=1" })).toBe(false);
  });

  it("limits each member separately", () => {
    const mayAsk = createLimiter(2, 1_000);
    expect([mayAsk("a", 0), mayAsk("a", 1), mayAsk("a", 2), mayAsk("b", 2), mayAsk("a", 1_001)]).toEqual([true, true, false, true, true]);
  });

  it("has no way to change a record or use the server key", () => {
    const folder = "src/modules/copilot";
    for (const file of readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((name) => /\.tsx?$/.test(name))) {
      const code = readFileSync(`${folder}/${file}`, "utf8");
      expect(code, file).not.toMatch(/\.(?:insert|update|upsert|rpc)\(|supabase\/admin|SECRET_KEY|\/actions"|"use server"/);
      if (/\.from\(/.test(code)) expect(code, file).not.toMatch(/\.delete\(/);
    }
  });
});
