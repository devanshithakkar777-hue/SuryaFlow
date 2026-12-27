import { documentChecklist } from "@/modules/applications/progress";
import type { ApplicationDetail } from "@/modules/applications/queries";
import type { ApplicationStatus } from "@/modules/applications/labels";
import type { Database } from "@/lib/supabase/database.types";
import { formatReference } from "@/lib/format";

/**
 * Everything a template may read. Notes, reasons, task text, document numbers, addresses and
 * attention reasons are left out on purpose, so a template cannot leak them.
 */
export type MessageFacts = {
  customerFirstName: string;
  installerName: string;
  contactPhone: string | null;
  application: ApplicationFacts | null;
};

export type ApplicationFacts = {
  reference: string;
  status: ApplicationStatus;
  stage: { label: string; reachedOn: string | null; hasEvidence: boolean; isOfficial: boolean };
  next: { label: string; actor: Database["public"]["Enums"]["stage_actor"] } | null;
  /** Null until the installation stage has been reached. */
  installed: { on: string | null } | null;
  /** Whether every required stage before installation has been recorded. */
  readyToInstall: boolean;
  documentsMissing: string[];
  documentsToReplace: string[];
  documentsInReview: string[];
  /** Verified, but no longer matching our record. For a staff warning only: it may be our mistake. */
  documentsInConflict: string[];
};

const TITLE = /^(mr|mrs|ms|miss|dr|shri|sri|smt|kum)\.?$/i;

/** The first given word of a name without its title. The full name when that word is only an initial. */
export function firstName(fullName: string): string {
  const words = fullName.trim().split(/\s+/);
  const named = words.length > 1 && TITLE.test(words[0]) ? words.slice(1) : words;
  return named[0].replace(/\./g, "").length > 1 ? named[0] : named.join(" ");
}

/** Only what the facts read, so a list of applications can use them too. */
type FactsSource = Pick<ApplicationDetail, "reference_no" | "status" | "current_stage_id"> & {
  scheme_versions: Pick<ApplicationDetail["scheme_versions"], "scheme_stages" | "scheme_document_requirements">;
  documents: Pick<ApplicationDetail["documents"][number], "document_type" | "status" | "findings">[];
  events: Pick<ApplicationDetail["events"][number], "to_stage_id" | "occurred_on" | "evidence_document_id">[];
};

export function applicationFacts(application: FactsSource): ApplicationFacts {
  const stages = application.scheme_versions.scheme_stages;
  const current = stages.find((stage) => stage.id === application.current_stage_id)!;
  const next = stages.find((stage) => stage.position > current.position && !stage.is_skippable);
  const installation = stages.find((stage) => stage.code === "installed");
  // Events are newest first, so this is the latest time a stage was reached.
  const reached = (stageId: string) => application.events.find((event) => event.to_stage_id === stageId);
  const currentEvent = reached(current.id);
  const askFor = documentChecklist(application).filter((item) => item.fromCustomer && item.neededNow);
  const labels = (state: (typeof askFor)[number]["state"]) =>
    askFor.filter((item) => item.state === state).map((item) => item.label);
  return {
    reference: formatReference(application.reference_no),
    status: application.status,
    stage: {
      label: current.label,
      reachedOn: currentEvent?.occurred_on ?? null,
      hasEvidence: Boolean(currentEvent?.evidence_document_id),
      isOfficial: current.is_official,
    },
    next: next ? { label: next.label, actor: next.actor } : null,
    installed:
      installation && current.position >= installation.position
        ? { on: reached(installation.id)?.occurred_on ?? null }
        : null,
    readyToInstall:
      !installation ||
      !stages.some(
        (stage) => !stage.is_skippable && stage.position > current.position && stage.position < installation.position,
      ),
    documentsMissing: labels("missing"),
    documentsToReplace: labels("rejected"),
    documentsInReview: labels("pending_review"),
    documentsInConflict: labels("conflict"),
  };
}

