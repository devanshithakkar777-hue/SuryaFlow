"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { activeHref, officeNav } from "./nav";

/** In a collapsed sidebar only the icons show, with the label as a tooltip on hover and focus. */
export function OfficeNav({ isOwner, onNavigate }: { isOwner: boolean; onNavigate?: () => void }) {
  const groups = officeNav(isOwner);
  const active = activeHref(
    groups.flatMap((group) => group.items),
    usePathname(),
  );
  return (
    <nav aria-label="Main" className="space-y-5 group-data-[collapsed=true]/sidebar:space-y-3">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="eyebrow mb-1 px-3 group-data-[collapsed=true]/sidebar:sr-only" aria-hidden>
            {group.label}
          </p>
          <ul
            aria-label={group.label}
            className="space-y-0.5 group-data-[collapsed=true]/sidebar:border-t group-data-[collapsed=true]/sidebar:border-border-strong/60 group-data-[collapsed=true]/sidebar:pt-3"
          >
            {group.items.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={href === active ? "page" : undefined}
                  className={cn(
                    "group/link relative flex min-h-11 items-center gap-3 rounded-lg border border-transparent px-3 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-9",
                    href === active
                      ? "border-border bg-card font-medium before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-r-full before:bg-solar"
                      : "text-foreground/80 hover:bg-secondary hover:text-foreground",
                  )}
                >
                  <Icon
                    className={cn("size-4 shrink-0", href === active ? "text-primary" : "text-muted-foreground")}
                    aria-hidden
                  />
                  <span className="group-data-[collapsed=true]/sidebar:pointer-events-none group-data-[collapsed=true]/sidebar:absolute group-data-[collapsed=true]/sidebar:left-full group-data-[collapsed=true]/sidebar:z-40 group-data-[collapsed=true]/sidebar:ml-3 group-data-[collapsed=true]/sidebar:rounded-md group-data-[collapsed=true]/sidebar:bg-foreground group-data-[collapsed=true]/sidebar:px-2 group-data-[collapsed=true]/sidebar:py-1 group-data-[collapsed=true]/sidebar:text-xs group-data-[collapsed=true]/sidebar:whitespace-nowrap group-data-[collapsed=true]/sidebar:text-background group-data-[collapsed=true]/sidebar:opacity-0 group-data-[collapsed=true]/sidebar:group-hover/link:opacity-100 group-data-[collapsed=true]/sidebar:group-focus-visible/link:opacity-100">
                    {label}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
