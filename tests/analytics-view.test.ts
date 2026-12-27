import { describe, expect, it } from "vitest";
import { addDays, parseFilters } from "@/modules/analytics/filters";
import { findFocus, formatDays, toDuration, type Report, type TimeStats } from "@/modules/analytics/report";

const none: TimeStats = { count: 0, average: null, median: null, longest: null };
const empty: Report = {
  applications: { total: 0, open: 0, on_hold: 0, completed: 0, withdrawn: 0, closed_by_authority: 0 },
  current: { active: 0, needs_attention: 0, blocked: 0, no_recent_progress: 0, awaiting_documents: 0, awaiting_official_update: 0 },
  stages: [],
  workload: [],
  documents: { waiting: 0, verified: 0, mismatched: 0, rejected: 0, need_replacement: 0, applications_with_problems: 0, oldest_waiting_days: null },
  tasks: { unfinished: 0, to_do: 0, in_progress: 0, blocked: 0, overdue: 0, undated: 0 },
  field: { unfinished: 0, to_do: 0, in_progress: 0, blocked: 0, overdue: 0, due_soon: 0 },
  visits: { today: 0, next_week: 0, later: 0, passed: 0, unplanned: 0, to_check: 0 },
  site_evidence: { missing: 0, rejected: 0, waiting: 0 },
  period: {
    completed: 0, completed_without_date: 0, documents_verified: 0, documents_rejected: 0, review_wait: none,
    tasks_finished: 0, field_tasks_finished: 0, task_time: none, tasks_without_valid_time: 0, stages: [],
  },
  messages: { reviewed: 0, sent: 0, not_sent: 0, customers: 0, cases_without: 0 },
  weeks: [],
};

describe("durations", () => {
  it("are hidden below five records and shown from five", () => {
    expect(toDuration(none)).toEqual({ kind: "insufficient", count: 0 });
    expect(toDuration({ count: 4, average: 2, median: 2, longest: 3 })).toEqual({ kind: "insufficient", count: 4 });
    expect(toDuration({ count: 5, average: 2, median: 2, longest: 3 }).kind).toBe("measured");
  });

  it("read as days, or hours under a day", () => {
    expect([0, 0.01, 0.5, 1, 1.26, 0.99].map(formatDays)).toEqual([
      "0 days", "Under an hour", "12 hours", "1 day", "1.3 days", "1 day",
    ]);
  });
});

describe("filters", () => {
  const known = { today: "2026-12-27", people: ["p1"], utilities: ["MGVCL"] };
  const raw = { from: "", to: "", person: "", status: "", discom: "" };

  it("default to the last 90 days including today", () => {
    const { filters, problems } = parseFilters(raw, known);
    expect(filters).toMatchObject({ from: "2026-09-29", to: "2026-12-27" });
    expect(problems).toEqual([]);
    expect(addDays(filters.from, 89)).toBe(filters.to);
  });

  it("accept one day and one year, and refuse what the database refuses", () => {
    const ok = (from: string, to: string) => parseFilters({ ...raw, from, to }, known).problems.length === 0;
    expect(ok("2026-12-27", "2026-12-27")).toBe(true);
    expect(ok("2025-12-26", "2026-12-27")).toBe(true);
    expect(ok("2025-12-25", "2026-12-27")).toBe(false);
    expect(ok("2026-12-20", "2026-12-19")).toBe(false);
    expect(ok("2026-12-20", "2026-12-28")).toBe(false);
    expect(ok("2026-02-30", "2026-12-27")).toBe(false);
  });

  it("name a person, status or DISCOM that cannot be used instead of applying it", () => {
    const { filters, problems } = parseFilters({ ...raw, person: "other", status: "completed", discom: "X" }, known);
    expect(filters).toMatchObject({ personId: "", status: "", utility: "" });
    expect(problems).toHaveLength(3);
  });
});

describe("where to look first", () => {
  const stage = (label: string, open: number, longest: number | null) => ({
    stage_code: label, label, position: 1, next_label: "Next", next_actor: "customer" as const,
    open_count: open, on_hold_count: 0, attention_count: 0,
    waiting: { count: open, average: longest, median: longest, longest },
  });

  it("says nothing without records", () => expect(findFocus(empty)).toEqual([]));

  it("names the fullest stage, and a slow step only with enough records", () => {
    const report: Report = {
      ...empty,
      stages: [stage("A", 2, 4), stage("B", 3, 9)],
      period: {
        ...empty.period,
        stages: [
          { stage_code: "slow", label: "Slow", position: 1, time: { count: 4, average: 90, median: 90, longest: 90 } },
          { stage_code: "ok", label: "Enough", position: 2, time: { count: 5, average: 8, median: 7, longest: 20 } },
        ],
      },
    };
    const focus = findFocus(report);
    expect(focus[0]).toMatchObject({ target: "stage", value: "B" });
    expect(focus[0].title).toContain("3 of 5");
    expect(focus[1]).toMatchObject({ target: "slow", value: "ok" });
  });
});
