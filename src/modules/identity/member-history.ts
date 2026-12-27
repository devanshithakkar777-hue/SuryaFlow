import type { Json } from "@/lib/supabase/database.types";
import { ROLE_LABELS, type StaffRole } from "./roles";

type Entry = { action: string; before: Json | null; after: Json | null };

const read = (value: Json | null, name: string) =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? value[name] : undefined;
const roleName = (value: Json | undefined) => ROLE_LABELS[value as StaffRole] ?? "another role";

/** An audit entry about a member in words, or null when it holds nothing to say. */
export function describeMemberEvent({ action, before, after }: Entry): string | null {
  if (action === "insert") return `Added as ${roleName(read(after, "role"))}`;
  if (action === "password_reset") return "Password reset by an owner";
  if (action === "password_reset_failed") return "The password reset did not work";
  if (action !== "update") return null;
  const changes: string[] = [];
  if (read(after, "role") !== undefined) {
    changes.push(`Role changed from ${roleName(read(before, "role"))} to ${roleName(read(after, "role"))}`);
  }
  if (read(after, "is_active") !== undefined) changes.push(read(after, "is_active") ? "Access restored" : "Access turned off");
  if (read(after, "full_name") !== undefined) changes.push(`Name changed to ${read(after, "full_name")}`);
  return changes.join(". ") || null;
}
