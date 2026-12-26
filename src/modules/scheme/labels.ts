import type { Database } from "@/lib/supabase/database.types";

export type IntakeStatus = Database["public"]["Enums"]["intake_status"];

export const INTAKE_LABELS: Record<IntakeStatus, string> = {
  paused: "New applications paused",
  reopening_announced: "Reopening announced, not confirmed",
  observed_open: "Seen open by staff",
  observed_closed: "Seen closed by staff",
  closed: "Closed",
};
