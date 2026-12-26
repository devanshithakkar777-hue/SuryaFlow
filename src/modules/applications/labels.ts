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

export const FINANCING_LABELS: Record<Enums["financing_type"], string> = {
  self: "Customer pays",
  loan: "Bank loan",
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
