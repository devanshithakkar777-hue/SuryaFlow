import { describe, expect, it } from "vitest";
import { containsPattern, listHref } from "@/lib/search-params";
import { reachableStages } from "@/modules/applications/progress";
import { buildStatusMessage, type StatusFacts } from "@/modules/applications/status-message";
import { customerSchema } from "@/modules/customers/schemas";
import { nextStatuses } from "@/modules/tasks/labels";

const facts: StatusFacts = {
  customerName: "Asha Demo Patel",
  reference: "SF-0001",
  installerName: "Demo Solar",
  city: "Anand",
  status: "open",
  stage: "Customer onboarded",
  stageReachedOn: "2026-12-24",
  next: { label: "Documents ready", actor: "installer" },
  documentsNeeded: ["Identity proof"],
  documentsToReplace: [],
};

describe("customer status message", () => {
  it("states only recorded facts and what is needed", () => {
    expect(buildStatusMessage(facts)).toBe(
      [
        "Hello Asha Demo Patel,",
        "",
        "Here is an update on your rooftop solar application SF-0001 for your home in Anand.",
        "",
        "Latest step on our record: Customer onboarded, 24 Dec 2026.",
        "Next step: Documents ready. Our team will do this.",
        "",
        "We still need these from you:",
        "- Identity proof",
        "",
        "Demo Solar",
      ].join("\n"),
    );
  });

  it("never promises a date for a step someone else does", () => {
    const text = buildStatusMessage({ ...facts, next: { label: "Central subsidy received", actor: "government" } });
    expect(text).toContain("cannot promise a date");
    expect(text).not.toMatch(/₹|Rs|\bdays\b/);
  });

  it("asks for nothing once the application is closed", () => {
    for (const status of ["completed", "withdrawn", "closed_by_authority"] as const) {
      const text = buildStatusMessage({ ...facts, status });
      expect(text).not.toContain("We still need");
      expect(text).not.toContain("Next step");
    }
  });
});

describe("rules shared with the database", () => {
  it("offers the next stage, plus the ones behind optional stages", () => {
    const stages = [
      { position: 10, is_skippable: false },
      { position: 20, is_skippable: true },
      { position: 30, is_skippable: false },
      { position: 40, is_skippable: false },
      { position: 50, is_skippable: true },
    ];
    const from = (position: number) =>
      reachableStages(stages, stages.find((stage) => stage.position === position)!).map((stage) => stage.position);
    expect(from(10)).toEqual([20, 30]);
    expect(from(30)).toEqual([40]);
    expect(from(40)).toEqual([50]);
    expect(from(50)).toEqual([]);
  });

  it("lets a technician finish, start or block a task, never cancel or reopen it", () => {
    expect(nextStatuses("open", false)).toEqual(["done", "in_progress", "blocked"]);
    expect(nextStatuses("done", false)).toEqual([]);
    expect(nextStatuses("done", true)).toEqual(["open"]);
  });
});

describe("input", () => {
  it("accepts the ways people write an Indian mobile number", () => {
    const phone = (value: string) =>
      customerSchema.safeParse({ customerId: "", fullName: "Test", phone: value, email: "" }).data?.phone;
    for (const value of ["9876543210", "+91 98765 43210", "098765-43210", "919876543210"]) {
      expect(phone(value), value).toBe("9876543210");
    }
    expect(phone("9198765432")).toBe("9198765432");
    expect(phone("12345")).toBeUndefined();
  });

  it("treats wildcards in a search as text and drops empty filters from links", () => {
    expect(containsPattern("50%_A\\")).toBe("%50\\%\\_a\\\\%");
    expect(listHref("/tasks", { q: "", page: 2 })).toBe("/tasks?page=2");
  });
});
