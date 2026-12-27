import { describe, expect, it } from "vitest";
import { groupWork, mainAction } from "@/modules/field/work-list";
import { formatItems, parseItems } from "@/modules/tasks/checklist";
import { describeEvent, type TaskEvent } from "@/modules/tasks/history";
import { nextStatuses, TASK_STATUS_LABELS, type TaskStatus } from "@/modules/tasks/labels";

const today = "2026-12-27";
const task = (id: string, status: TaskStatus, due_on: string | null, visit_on: string | null = null) => ({
  id, status, due_on, visit_on,
});

describe("groupWork", () => {
  it("puts each unfinished task in one section, most pressing first", () => {
    const sections = groupWork(
      [
        task("none", "open", null),
        task("later", "in_progress", "2026-12-28"),
        task("now", "open", today),
        task("stuck", "blocked", "2026-12-28"),
        task("stuck-undated", "blocked", null),
        task("late-and-stuck", "blocked", "2026-12-26"),
        task("late", "open", "2026-12-26"),
        task("visit-today", "open", "2026-12-30", today),
        task("missed-visit", "open", "2026-12-30", "2026-12-26"),
        task("visit-later", "open", today, "2026-12-28"),
      ],
      today,
    );
    expect(sections.map(({ key, tasks }) => [key, tasks.map(({ id }) => id)])).toEqual([
      ["today", ["now", "visit-today", "missed-visit"]],
      ["overdue", ["late-and-stuck", "late"]],
      ["blocked", ["stuck", "stuck-undated"]],
      ["upcoming", ["later", "visit-later"]],
      ["undated", ["none"]],
    ]);
  });

  it("puts today's visits in the order of the clock, before work without a time", () => {
    const visit = (id: string, visit_from: string | null) => ({ ...task(id, "open", today, today), visit_from });
    const [section] = groupWork([visit("any-time", null), visit("two", "14:00:00"), visit("ten", "10:00:00")], today);
    expect(section.tasks.map(({ id }) => id)).toEqual(["ten", "two", "any-time"]);
  });

  it("leaves out finished tasks and empty sections", () => {
    expect(groupWork([task("a", "done", "2026-12-01"), task("b", "cancelled", null)], today)).toEqual([]);
  });
});

describe("mainAction", () => {
  it("only offers a change the technician may make", () => {
    for (const status of Object.keys(TASK_STATUS_LABELS) as TaskStatus[]) {
      const action = mainAction(status);
      const allowed = nextStatuses(status, false);
      if (action) expect(allowed).toContain(action.status);
      else expect(allowed).toEqual([]);
    }
  });
});

describe("checklist text", () => {
  it("reads one item per line and writes the same text back", () => {
    const items = parseItems("evidence", " Roof photo \r\n\nMeter photo (Optional)\n");
    expect(items).toEqual([
      { section: "evidence", label: "Roof photo", required: true },
      { section: "evidence", label: "Meter photo", required: false },
    ]);
    expect(formatItems(items, "evidence")).toBe("Roof photo\nMeter photo (optional)");
    expect(formatItems(items, "handover")).toBe("");
  });
});

describe("describeEvent", () => {
  const event = { id: 1, from_value: null, to_value: null, reason: null, actor_id: null, at: "" };
  const say = (change: Partial<TaskEvent>) => describeEvent({ ...event, kind: "edited", ...change }, () => "Asha");

  it("puts each change into plain words", () => {
    expect(say({ kind: "status", from_value: "open", to_value: "blocked" })).toBe("changed it from To do to Blocked");
    expect(say({ kind: "assigned", to_value: "x" })).toBe("gave it to Asha");
    expect(say({ kind: "visit", to_value: "2026-12-28 10:00:00 12:30:00" })).toBe("planned the visit: 28 Dec 2026, 10:00 to 12:30");
    expect(say({ kind: "visit", to_value: "" })).toBe("cancelled the planned visit");
    expect(say({ kind: "review", to_value: "returned" })).toBe("sent it back for more work");
    expect(say({ kind: "due_date", from_value: "2026-12-28" })).toBe("changed the due date from 28 Dec 2026 to no date");
  });
});
