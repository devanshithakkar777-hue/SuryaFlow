import { describe, expect, it } from "vitest";
import { containsPattern, listHref } from "@/lib/search-params";
import { nextStatusesOf } from "@/modules/applications/labels";
import { reachableStages } from "@/modules/applications/progress";
import { customerSchema } from "@/modules/customers/schemas";
import { nextStatuses } from "@/modules/tasks/labels";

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

describe("status choices", () => {
  it("offers only reopening on a closed case", () => {
    expect(nextStatusesOf("open")).toEqual(["on_hold", "completed", "withdrawn", "closed_by_authority"]);
    for (const status of ["completed", "withdrawn", "closed_by_authority"] as const) {
      expect(nextStatusesOf(status)).toEqual(["open"]);
    }
  });
});
