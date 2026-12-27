import {
  Activity,
  Bell,
  ChartColumn,
  ChartNoAxesColumn,
  ClipboardList,
  FileText,
  FolderOpen,
  LayoutList,
  ListTodo,
  MessageCircleQuestion,
  MessageSquareText,
  Settings,
  UserRound,
  Users,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
};
export type OfficeNavItem = NavItem & {
  /** Set to true in the change that makes the page work. Items that are not ready are not shown. */
  ready: boolean;
  /** Shown to owners only. The page itself must check the role too. */
  ownerOnly?: boolean;
};
export type NavGroup = { label: string; items: readonly OfficeNavItem[] };

/** Grouped by the kind of work. */
const OFFICE_NAV: readonly NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { href: "/overview", label: "Overview", icon: LayoutList, ready: true },
      { href: "/action-centre", label: "Action centre", icon: Bell, ready: true },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/applications", label: "Applications", icon: FolderOpen, ready: true },
      { href: "/customers", label: "Customers", icon: Users, ready: true },
      { href: "/documents", label: "Documents", icon: FileText, ready: true },
      { href: "/tasks", label: "Tasks", icon: ListTodo, ready: true },
      { href: "/communications", label: "Messages", icon: MessageSquareText, ready: true },
    ],
  },
  {
    label: "Intelligence",
    items: [
      { href: "/monitoring", label: "Monitoring", icon: Activity, ready: true },
      { href: "/copilot", label: "Ask SuryaFlow", icon: MessageCircleQuestion, ready: true },
      { href: "/analytics", label: "Analytics", icon: ChartColumn, ready: true, ownerOnly: true },
      { href: "/evaluation", label: "AI Evaluation", icon: ChartNoAxesColumn, ready: true },
    ],
  },
  { label: "Administration", items: [{ href: "/settings", label: "Settings", icon: Settings, ready: true }] },
];

/** The groups this member can use. A group with nothing to show is left out. */
export function officeNav(isOwner: boolean): NavGroup[] {
  return OFFICE_NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.ready && (isOwner || !item.ownerOnly)),
  })).filter((group) => group.items.length > 0);
}

export const FIELD_NAV: readonly NavItem[] = [
  { href: "/field", label: "My tasks", icon: ClipboardList },
  { href: "/field/account", label: "Account", icon: UserRound },
];

/** The item for the current page: the longest matching path, so /field does not claim /field/account. */
export function activeHref(items: readonly NavItem[], pathname: string): string | undefined {
  return items
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}
