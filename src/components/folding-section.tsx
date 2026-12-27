"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import type { SectionProps } from "./section";

/** A section that is closed at first on a phone. On a wider screen it looks and works like any other. */
export function FoldingSection({ id, title, note, action, children }: SectionProps) {
  const [open, setOpen] = useState(false);

  // A link to this section has to show what it promises, also from this same page.
  useEffect(() => {
    const show = (hash: string) => {
      if (hash === `#${id}`) setOpen(true);
    };
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (link && link.pathname === location.pathname) show(link.hash);
    };
    const onHash = () => show(location.hash);
    onHash();
    document.addEventListener("click", onClick);
    window.addEventListener("hashchange", onHash);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("hashchange", onHash);
    };
  }, [id]);

  return (
    <section aria-labelledby={id} className="surface min-w-0 overflow-clip">
      <div
        className={cn(
          "relative flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-5 py-3 max-md:pr-14",
          !open && "max-md:border-b-0",
        )}
      >
        <h2 id={id} className="scroll-mt-20">
          {title}
        </h2>
        {note && <div className="text-xs text-muted-foreground">{note}</div>}
        {/* Above the button that covers this row on a phone. */}
        {action && <div className="relative z-10">{action}</div>}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-body`}
          aria-label={title}
          onClick={() => setOpen(!open)}
          className="absolute inset-0 flex items-center justify-end rounded-t-xl px-5 text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:hidden"
        >
          <ChevronDown className={cn("size-4 transition-transform motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
        </button>
      </div>
      <div id={`${id}-body`} className={cn(!open && "max-md:hidden")}>
        {children}
      </div>
    </section>
  );
}
