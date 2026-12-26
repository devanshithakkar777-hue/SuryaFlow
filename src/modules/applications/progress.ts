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
  state: "verified" | "pending_review" | "rejected" | "missing";
};

/** Each required document with the best copy we hold: verified, then waiting, then rejected. */
export function documentChecklist(application: ApplicationDetail): ChecklistItem[] {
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
          .map((document) => document.status),
      );
      const state = (["verified", "pending_review", "rejected"] as const).find((status) => held.has(status));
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
