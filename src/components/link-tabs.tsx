import Link from "next/link";
import { cn } from "@/lib/utils";

export type LinkTab = { href: string; label: string; active: boolean; /** How many are behind it. */ count?: number };

/** Switches between views of one page. Each view has its own address. */
export function LinkTabs({ label, tabs }: { label: string; tabs: LinkTab[] }) {
  return (
    <nav aria-label={label} className="flex max-w-full gap-1 overflow-x-auto rounded-lg bg-secondary p-0.5">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "flex min-h-9 items-center rounded-md border border-transparent px-3 text-[0.8125rem] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-7",
            tab.active ? "bg-card text-foreground shadow-card dark:bg-border-strong" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {tab.label}
          {tab.count !== undefined && " "}
          {tab.count !== undefined && <span className="ml-1 font-normal tabular-nums">{tab.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
