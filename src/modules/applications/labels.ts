import type { Database } from "@/lib/supabase/database.types";

type Enums = Database["public"]["Enums"];
export type ApplicationStatus = Enums["application_status"];

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  open: "Open",
  on_hold: "On hold",
  completed: "Completed",
  withdrawn: "Withdrawn",
  closed_by_authority: "Closed by authority",
};

/** A closed application takes no new documents or tasks. The database applies the same rule. */
export const isLiveStatus = (status: ApplicationStatus) => status === "open" || status === "on_hold";

/** The statuses a case can move to. A closed one is reopened first. The database applies the same rule. */
export const nextStatusesOf = (status: ApplicationStatus): ApplicationStatus[] =>
  isLiveStatus(status) ? (Object.keys(STATUS_LABELS) as ApplicationStatus[]).filter((value) => value !== status) : ["open"];

/** What proves that the authority closed an application. The database applies the same rule. */
export const CLOSURE_EVIDENCE_TYPES: readonly string[] = ["stage_evidence", "discom_letter"];

export const FINANCING_LABELS: Record<Enums["financing_type"], string> = {
  self: "Customer pays",
  loan: "Bank loan",
};

export const EQUIPMENT_LABELS: Record<Enums["equipment_kind"], string> = {
  solar_panel: "Solar panels",
  inverter: "Inverter",
  net_meter: "Net meter",
  mounting_structure: "Mounting structure",
  other: "Other equipment",
};

export const ACTOR_LABELS: Record<Enums["stage_actor"], string> = {
  installer: "Installer",
  customer: "Customer",
  discom: "DISCOM",
  government: "Government",
};

export const SOURCE_LABELS: Record<Enums["stage_source"], string> = {
  portal_screenshot: "Portal screenshot",
  discom_letter: "DISCOM letter",
  customer_confirmation: "Customer confirmation",
  phone_call: "Phone call",
  site_visit: "Site visit",
  internal: "Our own work",
};

export const DOCUMENT_STATUS_LABELS: Record<Enums["document_status"], string> = {
  pending_review: "To review",
  verified: "Verified",
  rejected: "Rejected",
  superseded: "Replaced",
};

export const toOptions = <Key extends string>(labels: Record<Key, string>) =>
  (Object.entries(labels) as [Key, string][]).map(([value, label]) => ({ value, label }));

export const keysOf = <Key extends string>(labels: Record<Key, string>) => Object.keys(labels) as [Key, ...Key[]];
