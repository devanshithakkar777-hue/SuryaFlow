import { describe, expect, it } from "vitest";
import type { Reason } from "@/modules/monitoring/rules";
import { toActionItems, type CaseRow } from "@/modules/notifications/action-items";
import { nextStepOf } from "@/modules/tasks/next-step";

const today = "2026-12-27";
const me = "me";
const reason = (kind: Reason["kind"], extra: Partial<Reason> = {}): Reason => ({
  kind,
  state: "needs_attention",
  key: `${kind}:${extra.record_id ?? "x"}`,
  detail: "Fix the rail",
  due_on: null,
  since: null,
  note: null,
  record_kind: kind.endsWith("_task") ? "task" : "application",
  record_id: "x",
  document_type: null,
  responsible_id: me,
  responsible_name: "Asha Patel",
  acknowledged_until: null,
  acknowledged_note: null,
  acknowledged_by: null,
  ...extra,
});
const row = (reasons: Reason[], ownerId = "other"): CaseRow => ({
  applicationId: "app",
  ownerId,
  about: "Meera Shah, SF-0001, Surat",
  reasons,
});
const run = (cases: CaseRow[]) => toActionItems({ cases, finished: [], memberId: me, today });

describe("toActionItems", () => {
  it("says what happened, why it matters, what to do next and who is responsible", () => {
    const { items } = run([row([reason("blocked_task", { record_id: "t1", detail: "Fix the rail: No ladder", note: "No ladder" })])]);
    expect(items).toEqual([
      expect.objectContaining({
        tone: "danger",
        title: "Task blocked",
        text: "Fix the rail: “No ladder”",
        why: expect.stringContaining("stands still"),
        next: { label: "Resolve what is blocking the task", href: "/tasks/t1" },
        who: "Asha Patel",
      }),
    ]);
  });

  it("shows blocked and unassigned work to everyone, but late work and case problems only to those who own them", () => {
    const colleague = { responsible_id: "other", responsible_name: "Ravi Joshi" };
    const reasons = [
      reason("blocked_task", { record_id: "t1", ...colleague }),
      reason("overdue_task", { record_id: "t2", ...colleague }),
      reason("unassigned_task", { record_id: "t3", ...colleague }),
      reason("missing_document", colleague),
    ];
    expect(run([row(reasons)]).items.map((item) => item.title)).toEqual(["Task blocked", "Task unassigned"]);
    expect(run([row(reasons, me)]).items.map((item) => item.title)).toEqual([
      "Task blocked",
      "Task unassigned",
      "Document missing",
    ]);
  });

  it("lists one piece of work once, and one entry for the other reasons of an application", () => {
    const { items } = run([
      row(
        [
          reason("blocked_task", { record_id: "t1" }),
          reason("overdue_task", { record_id: "t1", due_on: "2026-12-20" }),
          reason("inactive"),
          reason("missing_document"),
        ],
        me,
      ),
    ]);
    expect(items.map((item) => [item.title, item.more])).toEqual([
      ["Task blocked", 0],
      ["No progress", 1],
    ]);
  });

  it("leaves out what someone set aside, and counts it", () => {
    const aside = { acknowledged_until: "2026-12-30", acknowledged_note: "Waiting", acknowledged_by: "Ravi Joshi" };
    expect(run([row([reason("blocked_task", aside)])])).toEqual({ items: [], setAside: 1 });
  });

  it("puts finished work to check after urgent work and before paperwork", () => {
    const { items } = toActionItems({
      cases: [row([reason("missing_document")], me), row([reason("blocked_task", { record_id: "t1" })])],
      finished: [{ taskId: "t9", title: "Survey", about: "Meera Shah", note: null }],
      memberId: me,
      today,
    });
    expect(items.map((item) => item.tone)).toEqual(["danger", "warning", "neutral"]);
    expect(items[1]).toMatchObject({ next: { href: "/tasks/t9" }, who: "Anyone in the office" });
  });
});

describe("nextStepOf", () => {
  const task = {
    status: "open" as const, review: null, blocker: null, outcome: null, due_on: null, visit_on: null,
    progress_note: null, completion_note: null,
  };
  const context = { today, live: true, holder: "Demo Technician", caseOwner: "Asha Patel" };
  it("names who acts next", () => {
    const who = (change: object, around: object = {}) => nextStepOf({ ...task, ...change }, { ...context, ...around }).who;
    expect(who({})).toBe("Demo Technician");
    expect(who({ status: "blocked", blocker: "no_access" })).toBe("Asha Patel");
    expect(who({}, { holder: null })).toBe("Asha Patel");
    expect(who({ status: "done", review: "waiting" })).toBe("Anyone in the office");
    expect(who({ status: "done", review: "accepted" })).toBeNull();
    expect(who({}, { live: false })).toBeNull();
  });
  it("is urgent only for blocked and late work", () => {
    expect(nextStepOf({ ...task, status: "blocked" }, context).tone).toBe("danger");
    expect(nextStepOf({ ...task, due_on: "2026-12-26" }, context).tone).toBe("danger");
    expect(nextStepOf({ ...task, due_on: today }, context).tone).toBe("neutral");
  });
});
