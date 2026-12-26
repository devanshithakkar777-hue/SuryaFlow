import type { StaffRole } from "@/modules/identity/roles";

export type NavItem = { href: string; label: string; roles: readonly StaffRole[] };

/** Add an entry only when its page works. */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/scheme", label: "Scheme reference", roles: ["owner", "office_admin", "coordinator"] },
  { href: "/team", label: "Team", roles: ["owner"] },
  { href: "/field", label: "My tasks", roles: ["field"] },
];
