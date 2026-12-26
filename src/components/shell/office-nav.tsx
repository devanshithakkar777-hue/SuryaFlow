"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { activeHref, OFFICE_NAV } from "./nav";

/** In a collapsed sidebar only the icons show, with the label as a tooltip on hover and focus. */
export function OfficeNav({ isOwner, onNavigate }: { isOwner: boolean; onNavigate?: () => void }) {
  const items = OFFICE_NAV.filter((item) => item.ready && (isOwner || !item.ownerOnly));
  const active = activeHref(items, usePathname());
  return (
    <nav aria-label="Main">
      <ul className="space-y-1">
        {items.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={href === active ? "page" : undefined}
              className={cn(
                "group/link relative flex min-h-11 items-center gap-3 rounded-lg px-3 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-solar md:min-h-9",
                href === active
                  ? "bg-sidebar-active font-medium text-sidebar-foreground before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-solar"
                  : "text-sidebar-muted hover:bg-sidebar-active/60 hover:text-sidebar-foreground",
              )}
            >
              <Icon className={cn("size-[1.125rem] shrink-0", href === active && "text-solar")} aria-hidden />
              <span className="group-data-[collapsed=true]/sidebar:pointer-events-none group-data-[collapsed=true]/sidebar:absolute group-data-[collapsed=true]/sidebar:left-full group-data-[collapsed=true]/sidebar:z-40 group-data-[collapsed=true]/sidebar:ml-3 group-data-[collapsed=true]/sidebar:rounded-md group-data-[collapsed=true]/sidebar:bg-foreground group-data-[collapsed=true]/sidebar:px-2 group-data-[collapsed=true]/sidebar:py-1 group-data-[collapsed=true]/sidebar:text-xs group-data-[collapsed=true]/sidebar:whitespace-nowrap group-data-[collapsed=true]/sidebar:text-background group-data-[collapsed=true]/sidebar:opacity-0 group-data-[collapsed=true]/sidebar:group-hover/link:opacity-100 group-data-[collapsed=true]/sidebar:group-focus-visible/link:opacity-100">
                {label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
