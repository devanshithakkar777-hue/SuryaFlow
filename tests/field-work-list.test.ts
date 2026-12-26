import { describe, expect, it } from "vitest";
import { groupWork, mainAction } from "@/modules/field/work-list";
import { nextStatuses, TASK_STATUS_LABELS, type TaskStatus } from "@/modules/tasks/labels";

const today = "2026-12-27";
const task = (id: string, status: TaskStatus, due_on: string | null) => ({ id, status, due_on });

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
      ],
      today,
    );
    expect(sections.map(({ key, tasks }) => [key, tasks.map(({ id }) => id)])).toEqual([
      ["overdue", ["late-and-stuck", "late"]],
      ["blocked", ["stuck", "stuck-undated"]],
      ["today", ["now"]],
      ["upcoming", ["later"]],
      ["undated", ["none"]],
    ]);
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
