import { describe, expect, it } from "vitest";
import type { ChecklistItem } from "@/modules/applications/progress";
import type { ApplicationDetail } from "@/modules/applications/queries";
import { caseReadiness } from "@/modules/applications/readiness";

const today = "2026-12-27";
const stage = (id: string, position: number, is_official = false, actor = "installer") => ({
  id, code: id, label: `Stage ${id}`, position, actor, is_official, is_skippable: false, deadline_note: null,
});
const event = (to: string, recorded_at: string, evidence: string | null = null) => ({
  id: `event-${to}`, kind: "advance", to_stage_id: to, occurred_on: recorded_at.slice(0, 10), source: "phone_call",
  note: null, recorded_at, evidence_document_id: evidence, profiles: { full_name: "Asha" }, documents: null,
});
const document = (id: string, type: string, extra: object = {}) => ({
  id, document_type: type, original_name: `${id}.pdf`, status: "verified", rejection_reason: null,
  uploaded_at: "2026-12-20T10:00:00Z", document_types: { label: type }, findings: [], ...extra,
});
const task = (id: string, extra: object = {}) => ({
  id, title: `Task ${id}`, instructions: null, assignee_id: "tech", due_on: null, status: "open",
  progress_note: null, completion_note: null, completed_at: null, ...extra,
});
const item = (type: string, state: ChecklistItem["state"], neededNow = true): ChecklistItem => ({
  type, label: type, neededFor: "Stage b", neededNow, fromCustomer: true, isOfficial: true, state,
});
const team = [
  { id: "owner", full_name: "Asha", is_active: true },
  { id: "tech", full_name: "Ravi", is_active: true },
];

function assess(extra: object = {}, checklist: ChecklistItem[] = [], people = team) {
  const application = {
    id: "case", status: "open", status_reason: null, owner_id: "owner", current_stage_id: "a",
    scheme_versions: { scheme_stages: [stage("a", 1), stage("b", 2, true, "discom"), stage("c", 3)] },
    documents: [], tasks: [], events: [event("a", "2026-12-21T10:00:00Z")], attention: [], ...extra,
  } as unknown as ApplicationDetail;
  return caseReadiness({ application, checklist, team: people, today });
}

describe("case readiness", () => {
  it("keeps documents, our work and the official status apart", () => {
    const result = assess({ tasks: [task("1", { status: "blocked", progress_note: "Gate locked" })] }, [
      item("Bill", "verified"),
      item("Photo", "missing", false),
    ]);
    expect(result.documents).toMatchObject({ state: "ready", headline: "1 of 1 verified" });
    expect(result.work).toMatchObject({ state: "not_ready", headline: "Tasks: 1 blocked" });
    expect(result.official).toMatchObject({ state: "info", headline: "None recorded yet" });
  });

  it("links every problem to the place where it is fixed, most urgent first", () => {
    const { exceptions, next } = assess(
      {
        documents: [
          document("bill", "Bill", { findings: [{ severity: "blocker", status: "open" }] }),
          document("id", "Identity", { status: "pending_review" }),
        ],
        tasks: [task("late", { due_on: "2026-12-20" }), task("stuck", { status: "blocked" })],
        attention: [
          { kind: "official_deadline", detail: "Stage b", due_on: "2026-12-26" },
          { kind: "inactive", detail: "9 days without recorded progress", due_on: null },
        ],
      },
      [item("Bill", "conflict"), item("Identity", "pending_review"), item("Bank", "missing"), item("Letter", "rejected")],
    );
    expect(exceptions.map(({ label, href }) => [label, href])).toEqual([
      ["Official limit passed", "#stages"],
      ["Document problem", "/applications/case/documents?document=bill"],
      ["Task blocked", "#tasks"],
      ["Rejected document", "#documents"],
      ["Task overdue", "#tasks"],
      ["No progress", "#stages"],
      ["Missing document", "#documents"],
      ["To review", "/applications/case/documents?document=id"],
    ]);
    expect(next).toMatchObject({ href: "#stages", who: "Asha" });
  });

  it("names the assignee of an overdue task, and the case owner for a blocked one", () => {
    expect(assess({ tasks: [task("1", { due_on: "2026-12-20" })] }).next?.who).toBe("Ravi");
    expect(assess({ tasks: [task("1", { status: "blocked" })] }).next?.who).toBe("Asha");
  });

  it("asks for evidence of an official stage until a later file or the entry provides it", () => {
    const at = { current_stage_id: "b", events: [event("b", "2026-12-22T10:00:00Z")] };
    const labels = (extra: object) => assess({ ...at, ...extra }).exceptions.map(({ label }) => label);
    expect(labels({})).toEqual(["Evidence missing"]);
    expect(labels({ documents: [document("old", "stage_evidence")] })).toEqual(["Evidence missing"]);
    expect(labels({ documents: [document("new", "stage_evidence", { uploaded_at: "2026-12-23T10:00:00Z" })] })).toEqual([]);
    expect(labels({ documents: [document("x", "other")], events: [event("b", "2026-12-22T10:00:00Z", "x")] })).toEqual([]);
  });

  it("says who a quiet case is waiting for, and flags an owner who left", () => {
    expect(assess().next?.title).toBe("Waiting for the DISCOM: Stage b");
    const left = assess({}, [], [{ ...team[0], is_active: false }]);
    expect(left.next).toMatchObject({ href: "/applications/case/edit", action: "Choose a new owner" });
  });

  it("asks for nothing on a closed case, and only for a decision on a paused one", () => {
    const late = [task("1", { due_on: "2026-12-20" })];
    expect(assess({ status: "withdrawn", tasks: late })).toMatchObject({ next: null, exceptions: [] });
    expect(assess({ status: "on_hold", status_reason: "Family wedding", tasks: late })).toMatchObject({
      next: { title: "On hold: Family wedding", href: "#status" },
      exceptions: [],
    });
  });
});
