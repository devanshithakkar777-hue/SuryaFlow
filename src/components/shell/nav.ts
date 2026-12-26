import {
  Activity,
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
  /** Set to true in the change that makes the page work. Items that are not ready are not shown. */
  ready: boolean;
  /** Shown to owners only. The page itself must check the role too. */
  ownerOnly?: boolean;
};

export const OFFICE_NAV: readonly NavItem[] = [
  { href: "/overview", label: "Overview", icon: LayoutList, ready: true },
  { href: "/customers", label: "Customers", icon: Users, ready: true },
  { href: "/applications", label: "Applications", icon: FolderOpen, ready: true },
  { href: "/documents", label: "Documents", icon: FileText, ready: true },
  { href: "/tasks", label: "Tasks", icon: ListTodo, ready: true },
  { href: "/communications", label: "Messages", icon: MessageSquareText, ready: false },
  { href: "/monitoring", label: "Monitoring", icon: Activity, ready: false },
  { href: "/copilot", label: "Ask SuryaFlow", icon: MessageCircleQuestion, ready: false },
  { href: "/analytics", label: "Analytics", icon: ChartColumn, ready: false, ownerOnly: true },
  { href: "/evaluation", label: "AI Evaluation", icon: ChartNoAxesColumn, ready: true },
  { href: "/settings", label: "Settings", icon: Settings, ready: true },
];

export const FIELD_NAV: readonly NavItem[] = [
  { href: "/field", label: "My tasks", icon: ClipboardList, ready: true },
  { href: "/field/account", label: "Account", icon: UserRound, ready: true },
];

/** The item for the current page: the longest matching path, so /field does not claim /field/account. */
export function activeHref(items: readonly NavItem[], pathname: string): string | undefined {
  return items
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}
