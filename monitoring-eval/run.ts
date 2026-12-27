/** Loads the synthetic cases into a new installer, reads back what the rules say, and scores it. */
import { createHash, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import { todayInIndia } from "../src/lib/format";
import { explain } from "../src/modules/monitoring/explanation";
import { assessCase, CONDITION_CODES, reasonSchema, type AttentionState } from "../src/modules/monitoring/rules";
import type { EvalCase, EvalDocument } from "./cases";

type Db = SupabaseClient<Database>;
export type CaseResult = {
  id: string;
  what: string;
  expected: EvalCase["expected"];
  actual: { state: AttentionState | null; reasons: string[] };
  explanation: string;
  correct: boolean;
};

const DAY = 86_400_000;
const dateOf = (daysAgo: number) => todayInIndia(new Date(Date.now() - daysAgo * DAY));
const timeOf = (daysAgo: number) => new Date(Date.now() - daysAgo * DAY).toISOString();

function must<T>(result: { data: T; error: { message: string } | null }, step: string): NonNullable<T> {
  if (result.error) throw new Error(`${step}: ${result.error.message}`);
  return result.data as NonNullable<T>;
}

async function addPeople(db: Db, orgId: string) {
  const ids = {} as Record<"active" | "former", string>;
  for (const [key, isActive] of [["active", true], ["former", false]] as const) {
    const email = `monitoring-${key}-${randomUUID()}@test.local`;
    const created = await db.auth.admin.createUser({ email, password: randomUUID(), email_confirm: true });
    if (created.error) throw created.error;
    ids[key] = created.data.user.id;
    must(
      await db
        .from("profiles")
        .insert({ id: ids[key], org_id: orgId, full_name: `Synthetic ${key}`, email, role: "coordinator", is_active: isActive })
        .select("id"),
      "Person",
    );
  }
  return ids;
}

export async function runMonitoringCases(db: Db, cases: EvalCase[]): Promise<CaseResult[]> {
  const org = must(
    await db.from("organisations").insert({ name: "Monitoring evaluation (synthetic)", is_demo: true }).select("id").single(),
    "Company",
  );
  const people = await addPeople(db, org.id);
  const version = must(
    await db
      .from("scheme_versions")
      .select("id, scheme_stages(id, code, is_official)")
      .eq("scheme_code", "PMSG").eq("version", 1).single(),
    "Scheme",
  );
  const stageByCode = new Map(version.scheme_stages.map((stage) => [stage.code, stage]));
  const customer = must(
    await db.from("customers").insert({ org_id: org.id, full_name: "Synthetic Customer", phone: "9000000000" }).select("id").single(),
    "Customer",
  );

  const applicationIds = new Map<string, string>();
  for (const [index, item] of cases.entries()) {
    const id = randomUUID();
    applicationIds.set(item.id, id);
    const row = <T extends object>(value: T) => ({ org_id: org.id, application_id: id, ...value });
    must(
      await db.from("applications").insert({
        id, org_id: org.id, customer_id: customer.id, scheme_version_id: version.id,
        current_stage_id: stageByCode.get(item.stages.at(-1)![0])!.id, status: item.status ?? "open",
        utility_code: "MGVCL", consumer_number: String(80_000_000_000 + index), site_address: "1 Synthetic Road",
        site_city: "Anand", site_pincode: "388001", capacity_kwp: 3, financing: item.financing ?? "self",
        owner_id: people[item.owner ?? "active"], created_at: timeOf(item.stages[0][1]),
        last_progress_at: timeOf(item.lastProgressDaysAgo ?? item.stages.at(-1)![1]),
        documents_recheck_since: item.uncomparedForMinutes
          ? new Date(Date.now() - item.uncomparedForMinutes * 60_000).toISOString()
          : null,
      }).select("id"),
      item.id,
    );

    const addDocument = async ({ type, status, daysAgo, reopened }: Omit<EvalDocument, "problem">) => {
      const reviewed = status !== "pending_review";
      return must(
        await db.from("documents").insert(row({
          document_type: type, status, storage_path: `${org.id}/${id}/${randomUUID()}.pdf`, original_name: "synthetic.pdf",
          mime_type: "application/pdf", size_bytes: 1, sha256: createHash("sha256").update(randomUUID()).digest("hex"),
          uploaded_by: people.active, uploaded_at: timeOf(daysAgo), reviewed_by: reviewed ? people.active : null,
          reviewed_at: reviewed ? timeOf(daysAgo) : null, rejection_reason: status === "rejected" ? "Not readable" : null,
          reopen_reason: reopened ? "Wrong person" : null,
        })).select("id").single(),
        `${item.id} document`,
      ).id;
    };

    let from: string | null = null;
    for (const [code, daysAgo] of item.stages) {
      const stage = stageByCode.get(code)!;
      const evidence: string | null =
        stage.is_official && !item.withoutEvidence
          ? await addDocument({ type: "stage_evidence", status: "verified", daysAgo })
          : null;
      must(
        await db.from("stage_events").insert(row({
          kind: item.withoutEvidence && from ? ("import" as const) : ("advance" as const),
          from_stage_id: from, to_stage_id: stage.id, occurred_on: dateOf(daysAgo),
          source: stage.is_official ? ("portal_screenshot" as const) : ("internal" as const), note: "Synthetic entry",
          evidence_document_id: evidence, recorded_by: people.active, recorded_at: timeOf(daysAgo),
        })).select("id"),
        `${item.id} stage`,
      );
      from = stage.id;
    }
    const loan = Object.entries(item.loan ?? {});
    if (loan.length > 0) {
      must(
        await db.from("loan_events").insert(loan.map(([kind, daysAgo]) => row({
          kind, occurred_on: dateOf(daysAgo), source: "customer_confirmation" as const, recorded_by: people.active,
        }))).select("id"),
        `${item.id} loan`,
      );
    }
    for (const document of item.documents ?? []) {
      const documentId = await addDocument(document);
      if (!document.problem) continue;
      const dismissed = document.problem.status === "dismissed";
      must(
        await db.from("findings").insert(row({
          document_id: documentId, source: "rule" as const, code: "synthetic", severity: document.problem.severity,
          message: "Synthetic problem", details: { signature: documentId }, status: document.problem.status,
          resolved_by: dismissed ? people.active : null, resolved_at: dismissed ? timeOf(0) : null,
          resolution_note: dismissed ? "Checked by a person" : null,
        })).select("id"),
        `${item.id} problem`,
      );
    }
    for (const task of item.tasks ?? []) {
      const done = task.status === "done";
      const assignee = task.assignee ?? "active";
      must(
        await db.from("tasks").insert(row({
          title: "Synthetic task", status: task.status, due_on: dateOf(-task.dueInDays),
          assignee_id: assignee === "none" ? null : people[assignee],
          progress_note: task.status === "blocked" ? "Synthetic blocker" : null,
          completed_at: done ? timeOf(0) : null, completed_by: done ? people.active : null,
        })).select("id"),
        `${item.id} task`,
      );
    }
  }

  const [queue, list] = await Promise.all([
    db.from("attention_queue").select("application_id, state, reasons").eq("org_id", org.id),
    db.from("application_list").select("id, attention_state").eq("org_id", org.id),
  ]);
  const rows = new Map(must(queue, "Queue").map((row) => [row.application_id, row]));
  const states = new Map(must(list, "List").map((row) => [row.id, row.attention_state]));
  const today = todayInIndia();
  return cases.map((item) => {
    const id = applicationIds.get(item.id)!;
    const reasons = reasonSchema.array().parse(rows.get(id)?.reasons ?? []);
    const assessment = assessCase(reasons, { applicationId: id, today });
    const state = states.get(id) as AttentionState | null;
    // The database and the TypeScript module must agree on the state.
    if ((state ?? "on_track") !== assessment.state) throw new Error(`${item.id}: the list and the module disagree`);
    const actual = { state, reasons: reasons.map((reason) => reason.kind) };
    const sorted = (kinds: readonly string[]) => [...kinds].sort().join();
    return {
      id: item.id, what: item.what, expected: item.expected, actual, explanation: explain(assessment),
      correct: actual.state === item.expected.state && sorted(actual.reasons) === sorted(item.expected.reasons),
    };
  });
}

export type Score = { name: string; expected: number; truePositives: number; falsePositives: number; falseNegatives: number };
const ratio = (part: number, whole: number) => (whole === 0 ? null : part / whole);
export const precision = (score: Score) => ratio(score.truePositives, score.truePositives + score.falsePositives);
export const recall = (score: Score) => ratio(score.truePositives, score.truePositives + score.falseNegatives);

function scoreCounts(name: string, pairs: { expected: number; actual: number }[]): Score {
  const total: Score = { name, expected: 0, truePositives: 0, falsePositives: 0, falseNegatives: 0 };
  for (const { expected, actual } of pairs) {
    total.expected += expected;
    total.truePositives += Math.min(expected, actual);
    total.falsePositives += Math.max(actual - expected, 0);
    total.falseNegatives += Math.max(expected - actual, 0);
  }
  return total;
}

/** Counts every reason, so a case with three missing documents counts three times. */
export function scoreResults(results: CaseResult[]) {
  const times = (kinds: readonly string[], code: string) => kinds.filter((kind) => kind === code).length;
  const byReason = CONDITION_CODES.map((code) =>
    scoreCounts(code, results.map(({ expected, actual }) => ({ expected: times(expected.reasons, code), actual: times(actual.reasons, code) }))),
  );
  const flagged = (state: AttentionState | null) => Number(state === "blocked" || state === "needs_attention");
  const cases = [
    scoreCounts("Case flagged at all", results.map((r) => ({ expected: flagged(r.expected.state), actual: flagged(r.actual.state) }))),
    scoreCounts("Case blocked", results.map((r) => ({ expected: Number(r.expected.state === "blocked"), actual: Number(r.actual.state === "blocked") }))),
  ];
  return { cases, byReason };
}
