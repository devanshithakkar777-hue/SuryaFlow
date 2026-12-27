import { describe, expect, it } from "vitest";
import type { ChecklistItem } from "@/modules/applications/progress";
import type { ApplicationDetail } from "@/modules/applications/queries";
import { caseReadiness } from "@/modules/applications/readiness";

const today = "2026-12-27";
const stage = (id: string, position: number, is_official = false, actor = "installer") => ({
  id, code: id, label: `Stage ${id}`, position, actor, is_official, is_skippable: false, deadline_note: null,
});
const event = (to: string, recorded_at: string) => ({
  id: `event-${to}`, kind: "advance", to_stage_id: to, occurred_on: recorded_at.slice(0, 10), source: "phone_call",
  note: null, recorded_at, evidence_document_id: null, profiles: { full_name: "Asha" }, documents: null,
});
const reason = (kind: string, detail: string, extra: object = {}) => ({
  kind, detail, state: "needs_attention", key: `${kind}-${detail}`, due_on: null, since: null, note: null,
  record_kind: "application", record_id: "case", document_type: null, responsible_id: null, responsible_name: null,
  acknowledged_until: null, acknowledged_note: null, acknowledged_by: null, ...extra,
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

  it("takes problems from the monitoring rules, in their order, and links each to its place", () => {
    const { exceptions, next } = assess({
      attention: [
        reason("official_deadline", "Stage b", { due_on: "2026-12-26" }),
        reason("document_conflict", "Bill: Another number", { state: "blocked", note: "Another number", record_kind: "document", record_id: "bill" }),
        reason("blocked_task", "Survey", { state: "blocked", note: "Gate locked", responsible_id: "tech", responsible_name: "Ravi" }),
        reason("inactive", "9 days without recorded progress"),
        reason("missing_document", "Bank proof"),
      ],
    });
    expect(exceptions.map(({ label, tone, who, href }) => [label, tone, who, href])).toEqual([
      ["Official limit passed", "danger", "Asha", "#stages"],
      ["Document mismatch", "danger", "Asha", "/applications/case/documents?document=bill"],
      ["Task blocked", "danger", "Ravi", "#tasks"],
      ["No progress", "warning", "Asha", "#stages"],
      ["Document missing", "neutral", "Asha", "/applications/case/documents"],
    ]);
    expect(next).toMatchObject({ who: "Asha", href: "#stages", detail: expect.stringContaining("Official limit passed") });
  });

  it("keeps an acknowledged problem listed, but moves on to the next action", () => {
    const seen = { acknowledged_until: "2026-12-30", acknowledged_note: "Called them", acknowledged_by: "Asha" };
    const { exceptions, next } = assess({
      attention: [reason("inactive", "9 days", seen), reason("missing_document", "Bank proof")],
    });
    expect(exceptions[0].acknowledged).toMatchObject({ by: "Asha", until: "2026-12-30" });
    expect(next?.detail).toContain("Bank proof");
  });

  it("says who a quiet case is waiting for, and flags an owner who left", () => {
    expect(assess().next?.title).toBe("Waiting for the DISCOM: Stage b");
    const left = assess({ attention: [reason("inactive_owner", "Asha")] }, [], [{ ...team[0], is_active: false }]);
    expect(left.work).toMatchObject({ state: "not_ready", headline: "No active owner" });
    expect(left.next?.href).toBe("/applications/case/edit");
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
