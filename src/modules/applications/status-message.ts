import type { Database } from "@/lib/supabase/database.types";
import { formatDate } from "@/lib/format";
import type { ApplicationStatus } from "./labels";

export type StatusFacts = {
  customerName: string;
  reference: string;
  installerName: string;
  city: string;
  status: ApplicationStatus;
  stage: string;
  stageReachedOn: string | null;
  next: { label: string; actor: Database["public"]["Enums"]["stage_actor"] } | null;
  /** Documents the customer still has to give us, or give us again. */
  documentsNeeded: string[];
  documentsToReplace: string[];
};

const NEXT_STEP_BY: Record<NonNullable<StatusFacts["next"]>["actor"], string> = {
  installer: "Our team will do this.",
  customer: "This step needs you. We will help you with it.",
  discom: "The electricity company does this, so we cannot promise a date.",
  government: "The government does this, so we cannot promise a date.",
};

/**
 * A plain update built only from recorded facts: no model, no guesses, no subsidy amounts or
 * promised dates. Staff read it, change it if needed and send it themselves.
 */
export function buildStatusMessage(facts: StatusFacts): string {
  const lines = [
    `Hello ${facts.customerName},`,
    "",
    `Here is an update on your rooftop solar application ${facts.reference} for your home in ${facts.city}.`,
    "",
    `Latest step on our record: ${facts.stage}${facts.stageReachedOn ? `, ${formatDate(facts.stageReachedOn)}` : ""}.`,
  ];

  if (facts.status === "completed") {
    lines.push("All steps on our record are complete.");
  } else if (facts.status === "withdrawn" || facts.status === "closed_by_authority") {
    lines.push("This application is closed on our record. Please call us if you have a question about it.");
  } else {
    if (facts.status === "on_hold") lines.push("The application is on hold at the moment.");
    else if (facts.next) lines.push(`Next step: ${facts.next.label}. ${NEXT_STEP_BY[facts.next.actor]}`);
    if (facts.documentsNeeded.length > 0) {
      lines.push("", "We still need these from you:", ...facts.documentsNeeded.map((name) => `- ${name}`));
    }
    if (facts.documentsToReplace.length > 0) {
      lines.push(
        "",
        "Please send these again, because we could not accept the copy we have:",
        ...facts.documentsToReplace.map((name) => `- ${name}`),
      );
    }
  }
  lines.push("", `${facts.installerName}`);
  return lines.join("\n");
}
