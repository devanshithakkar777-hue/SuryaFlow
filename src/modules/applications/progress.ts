import type { ApplicationDetail } from "./queries";

type Version = ApplicationDetail["scheme_versions"];
type Stage = Version["scheme_stages"][number];

/** The stages a case can advance to: the next one, or a later one past optional stages only. */
export function reachableStages<S extends Pick<Stage, "position" | "is_skippable">>(stages: S[], current: S): S[] {
  const later = stages.filter((stage) => stage.position > current.position);
  const firstRequired = later.findIndex((stage) => !stage.is_skippable);
  return firstRequired === -1 ? later : later.slice(0, firstRequired + 1);
}

export type ChecklistItem = {
  type: string;
  label: string;
  neededFor: string;
  /** Needed for the next required stage or an earlier one. */
  neededNow: boolean;
  fromCustomer: boolean;
  isOfficial: boolean;
  /** "conflict" is verified, but with a serious problem found since. */
  state: "verified" | "pending_review" | "rejected" | "missing" | "conflict";
};

/** Whether a document counts as verified. The database applies the same rule to stages. */
export const hasConflict = (document: Pick<ApplicationDetail["documents"][number], "status" | "findings">) =>
  document.status === "verified" &&
  document.findings.some((finding) => finding.severity === "blocker" && finding.status !== "dismissed");

/** Only what the checklist reads, so a narrower query can use it too. */
type ChecklistSource = Pick<ApplicationDetail, "current_stage_id"> & {
  scheme_versions: Pick<Version, "scheme_document_requirements"> & {
    scheme_stages: Pick<Stage, "id" | "code" | "label" | "position" | "is_skippable">[];
  };
  documents: Pick<ApplicationDetail["documents"][number], "document_type" | "status" | "findings">[];
};

/** Each required document with the best copy we hold: verified, then with a problem, waiting, then rejected. */
export function documentChecklist(application: ChecklistSource): ChecklistItem[] {
  const { scheme_stages: stages, scheme_document_requirements: requirements } = application.scheme_versions;
  const current = stages.find((stage) => stage.id === application.current_stage_id)!;
  const next = stages.find((stage) => stage.position > current.position && !stage.is_skippable) ?? current;
  const byCode = new Map(stages.map((stage) => [stage.code, stage]));
  return requirements
    .map((requirement) => {
      const stage = byCode.get(requirement.required_for_stage)!;
      const held = new Set(
        application.documents
          .filter((document) => document.document_type === requirement.document_type)
          .map((document) => (hasConflict(document) ? ("conflict" as const) : document.status)),
      );
      const state = (["verified", "conflict", "pending_review", "rejected"] as const).find((status) => held.has(status));
      return {
        position: stage.position,
        type: requirement.document_type,
        label: requirement.document_types.label,
        neededFor: stage.label,
        neededNow: stage.position <= next.position,
        fromCustomer: requirement.document_types.from_customer,
        isOfficial: requirement.basis === "official",
        state: state ?? ("missing" as const),
      };
    })
    .sort((a, b) => a.position - b.position || a.label.localeCompare(b.label));
}
