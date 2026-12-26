import {
  ChartNoAxesColumn,
  ClipboardList,
  FileText,
  FolderOpen,
  LayoutList,
  ListTodo,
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
};

export const OFFICE_NAV: readonly NavItem[] = [
  { href: "/overview", label: "Overview", icon: LayoutList, ready: true },
  { href: "/customers", label: "Customers", icon: Users, ready: false },
  { href: "/applications", label: "Applications", icon: FolderOpen, ready: false },
  { href: "/documents", label: "Documents", icon: FileText, ready: false },
  { href: "/tasks", label: "Tasks", icon: ListTodo, ready: false },
  { href: "/evaluation", label: "AI Evaluation", icon: ChartNoAxesColumn, ready: false },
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
