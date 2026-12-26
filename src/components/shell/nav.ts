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
};
export type NavGroup = { label: string; items: readonly NavItem[] };

/** Grouped by the kind of work. Add an entry only in the change that makes its page work. */
export const OFFICE_NAV: readonly NavGroup[] = [
  { label: "Workspace", items: [{ href: "/overview", label: "Overview", icon: LayoutList }] },
  {
    label: "Operations",
    items: [
      { href: "/applications", label: "Applications", icon: FolderOpen },
      { href: "/customers", label: "Customers", icon: Users },
      { href: "/documents", label: "Documents", icon: FileText },
      { href: "/tasks", label: "Tasks", icon: ListTodo },
    ],
  },
  { label: "Intelligence", items: [{ href: "/evaluation", label: "AI Evaluation", icon: ChartNoAxesColumn }] },
  { label: "Administration", items: [{ href: "/settings", label: "Settings", icon: Settings }] },
];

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
