import { describe, expect, it } from "vitest";
import { checkTarget, PRACTICE_APP, RESULTS_PROJECT } from "../scripts/check-target";

const practice = `https://${"a".repeat(20)}.supabase.co`;
const run = (app: string, supabaseUrl: string, local = false) => () => checkTarget({ app, supabaseUrl, local });

describe("where the hosted check may run", () => {
  it("runs on the practice app with its own project", () => {
    expect(run(PRACTICE_APP, practice)()).toBe(`sb-${"a".repeat(20)}-auth-token`);
    expect(run("http://localhost:3000", "http://127.0.0.1:54321", true)()).toBe("sb-127-auth-token");
  });

  it("never runs with the project that holds the timed results", () => {
    expect(run(PRACTICE_APP, `https://${RESULTS_PROJECT}.supabase.co`)).toThrow("timed results");
    expect(run("http://localhost:3000", `https://${RESULTS_PROJECT}.supabase.co`, true)).toThrow("--local");
  });

  it.each([
    ["another app", "https://suryaflow.example.com", practice],
    ["the practice app without encryption", "http://suryaflow.onrender.com", practice],
    ["a similar name", "https://suryaflow.onrender.com.example.com", practice],
    ["a local app without --local", "http://localhost:3000", "http://127.0.0.1:54321"],
    ["a local database", PRACTICE_APP, "http://127.0.0.1:54321"],
    ["a similar database name", PRACTICE_APP, `https://${"a".repeat(20)}.supabase.co.example.com`],
    ["missing settings", PRACTICE_APP, ""],
  ])("refuses %s", (_name, app, supabaseUrl) => {
    expect(run(app, supabaseUrl)).toThrow();
  });
});
