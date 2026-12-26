import { describe, expect, it } from "vitest";
import { todayInIndia } from "@/lib/format";
import { describeReasons } from "@/modules/overview/attention";

describe("describeReasons", () => {
  it("separates an official limit that has passed from one that is near", () => {
    const lines = describeReasons(
      [
        { kind: "official_deadline", detail: "Vendor selected", due_on: "2026-12-25" },
        { kind: "official_deadline", detail: "Agreement uploaded", due_on: "2026-12-26" },
      ],
      "2026-12-26",
    );
    expect(lines.map((line) => line.label)).toEqual(["Official limit passed", "Official limit near"]);
  });

  it("shows a blocked task and a verified document with a problem as urgent", () => {
    const lines = describeReasons(
      [
        { kind: "document_conflict", detail: "Electricity bill: Another number", due_on: null },
        { kind: "blocked_task", detail: "Take photos: Roof is locked", due_on: null },
      ],
      "2026-12-26",
    );
    expect(lines).toEqual([
      { tone: "danger", label: "Document problem", text: "Electricity bill: Another number" },
      { tone: "danger", label: "Task blocked", text: "Take photos: Roof is locked" },
    ]);
  });

  it("groups documents into one line each", () => {
    const lines = describeReasons(
      [
        { kind: "missing_document", detail: "Bank proof", due_on: null },
        { kind: "unverified_document", detail: "Electricity bill", due_on: null },
        { kind: "missing_document", detail: "Identity proof", due_on: null },
      ],
      "2026-12-26",
    );
    expect(lines).toEqual([
      { tone: "neutral", label: "Missing", text: "Bank proof; Identity proof" },
      { tone: "neutral", label: "To review", text: "Electricity bill" },
    ]);
  });
});

it("uses the date in India, not the server's", () => {
  expect(todayInIndia(new Date("2026-12-26T19:00:00Z"))).toBe("2026-12-27");
});
