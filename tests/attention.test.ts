import { describe, expect, it } from "vitest";
import { todayInIndia } from "@/lib/format";
import { describeReasons, summariseAttention, type AttentionReason } from "@/modules/overview/attention";

const TODAY = "2026-12-26";
const reason = (
  kind: AttentionReason["kind"],
  detail: string,
  extra: Partial<AttentionReason> = {},
): AttentionReason => ({
  kind,
  state: "needs_attention",
  key: `${kind}-${detail}`,
  detail,
  due_on: null,
  since: null,
  note: null,
  record_kind: "application",
  record_id: "record",
  document_type: null,
  responsible_id: null,
  responsible_name: null,
  acknowledged_until: null,
  acknowledged_note: null,
  acknowledged_by: null,
  ...extra,
});
const context = { applicationId: "case", today: TODAY };

describe("describeReasons", () => {
  it("separates an official limit that has passed from one that is near", () => {
    const lines = describeReasons(
      [
        reason("official_deadline", "Vendor selected", { due_on: "2026-12-25" }),
        reason("official_deadline", "Agreement uploaded", { due_on: "2026-12-26" }),
      ],
      TODAY,
    );
    expect(lines.map((line) => line.label)).toEqual(["Official limit passed", "Official limit near"]);
  });

  it("marks what stops a case as urgent", () => {
    const lines = describeReasons(
      [reason("document_conflict", "Electricity bill"), reason("blocked_task", "Take photos")],
      TODAY,
    );
    expect(lines.map((line) => line.tone)).toEqual(["danger", "danger"]);
  });

  it("groups documents into one line each", () => {
    const lines = describeReasons(
      [
        reason("missing_document", "Bank proof"),
        reason("missing_document", "Identity proof"),
        reason("unverified_document", "Electricity bill"),
      ],
      TODAY,
    );
    expect(lines).toEqual([
      { tone: "neutral", label: "Document missing", text: "Bank proof; Identity proof" },
      { tone: "neutral", label: "Waiting for review", text: "Electricity bill" },
    ]);
  });
});

describe("summariseAttention", () => {
  const noted = { acknowledged_until: "2026-12-30", acknowledged_note: "Customer away", acknowledged_by: "Demo" };

  it("takes the next step and the person from the most urgent reason nobody has noted", () => {
    const summary = summariseAttention(
      [
        reason("overdue_task", "Call customer", noted),
        reason("inactive", "9 days", { responsible_id: "p", responsible_name: "Demo Coordinator" }),
      ],
      context,
    );
    expect(summary).toMatchObject({
      priority: "high",
      responsible: "Demo Coordinator",
      nextHref: "/applications/case",
    });
    expect(summary.reasons).toHaveLength(2);
  });

  it("asks for nothing new when every reason is noted, and says until when", () => {
    const summary = summariseAttention([reason("overdue_task", "Call customer", noted)], context);
    expect(summary).toMatchObject({ priority: "normal", nextStep: "Already noted. Look again on 30 Dec 2026" });
  });
});

it("uses the date in India, not the server's", () => {
  expect(todayInIndia(new Date("2026-12-26T19:00:00Z"))).toBe("2026-12-27");
});
