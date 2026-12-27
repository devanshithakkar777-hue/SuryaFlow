"use client";

import { useEffect, useRef } from "react";
import { SearchInput } from "@/components/search-input";

/** Finds applications and customers from any page. Ctrl K or Cmd K moves the keyboard here. */
export function GlobalSearch() {
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      event.preventDefault();
      form.current?.querySelector<HTMLInputElement>("[name=q]")?.select();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <form
      ref={form}
      action="/applications"
      role="search"
      aria-label="Applications and customers"
      className="group/search peer relative min-w-0 flex-1 md:max-w-lg"
    >
      <input type="hidden" name="status" value="all" />
      <SearchInput
        name="q"
        aria-label="Search applications and customers"
        aria-keyshortcuts="Control+K Meta+K"
        placeholder="Search name, mobile, consumer or SF number"
        className="h-10 border-transparent bg-secondary/70 text-ellipsis hover:border-transparent hover:bg-secondary focus-visible:bg-card md:h-9 lg:pr-16"
      />
      <kbd
        className="pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 rounded-sm border border-border-strong bg-card px-1.5 font-sans text-[0.6875rem] leading-5 text-muted-foreground group-focus-within/search:hidden lg:block"
        aria-hidden
      >
        Ctrl K
      </kbd>
    </form>
  );
}
