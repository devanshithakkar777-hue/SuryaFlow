import type { Database } from "@/lib/supabase/database.types";

export type StaffRole = Database["public"]["Enums"]["staff_role"];

export const ROLE_LABELS: Record<StaffRole, string> = {
  owner: "Owner",
  office_admin: "Office admin",
  coordinator: "Application coordinator",
  field: "Field technician",
};

export const STAFF_ROLES = Object.keys(ROLE_LABELS) as [StaffRole, ...StaffRole[]];
export const OFFICE_ROLES: readonly StaffRole[] = ["owner", "office_admin", "coordinator"];

export function homePathFor(role: StaffRole): "/field" | "/overview" {
  return role === "field" ? "/field" : "/overview";
}
