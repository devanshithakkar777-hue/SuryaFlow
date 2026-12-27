"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useSyncExternalStore } from "react";
import { parseTheme, THEME_COOKIE, THEMES, type Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const OPTIONS = {
  light: { label: "Light", icon: Sun },
  dark: { label: "Dark", icon: Moon },
  system: { label: "Device", icon: Monitor },
} as const;

// The attribute on <html> is the one place that holds the theme, so two controls on a page agree.
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function choose(theme: Theme) {
  const secure = location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax${secure}`;
  document.documentElement.dataset.theme = theme;
}

const FRAME = "grid grid-cols-3 gap-0.5 rounded-lg bg-secondary p-0.5";

const option = (active: boolean) =>
  cn(
    "focus-ring flex min-h-11 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors md:min-h-8",
    active ? "bg-card text-foreground shadow-card dark:bg-border-strong" : "text-muted-foreground hover:text-foreground",
  );

function useTheme() {
  return useSyncExternalStore(
    subscribe,
    () => parseTheme(document.documentElement.dataset.theme),
    () => null,
  );
}

function OptionText({ theme }: { theme: Theme }) {
  const { label, icon: Icon } = OPTIONS[theme];
  return (
    <>
      <Icon className="size-3.5" aria-hidden />
      {label}
    </>
  );
}

/** Light, dark, or whatever the device uses. Remembered on this device only. */
export function ThemeChoice({ className }: { className?: string }) {
  const current = useTheme();
  return (
    <div role="group" aria-label="Colour theme" className={cn(FRAME, className)}>
      {THEMES.map((theme) => (
        <button
          key={theme}
          type="button"
          aria-pressed={theme === current}
          onClick={() => choose(theme)}
          className={option(theme === current)}
        >
          <OptionText theme={theme} />
        </button>
      ))}
    </div>
  );
}

/** The same choice inside a menu, where the arrow keys have to reach it. The menu stays open to compare. */
export function ThemeMenuChoice({ className }: { className?: string }) {
  const current = useTheme();
  return (
    <DropdownMenu.RadioGroup
      aria-label="Colour theme"
      value={current ?? ""}
      onValueChange={(value) => choose(parseTheme(value))}
      className={cn(FRAME, className)}
    >
      {THEMES.map((theme) => (
        <DropdownMenu.RadioItem
          key={theme}
          value={theme}
          onSelect={(event) => event.preventDefault()}
          className={cn(option(theme === current), "cursor-default data-highlighted:ring-2 data-highlighted:ring-ring")}
        >
          <OptionText theme={theme} />
        </DropdownMenu.RadioItem>
      ))}
    </DropdownMenu.RadioGroup>
  );
}
