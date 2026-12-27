"use client";

import { Monitor, Moon, Sun } from "lucide-react";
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

/** Light, dark, or whatever the device uses. Remembered on this device only. */
export function ThemeChoice({ className }: { className?: string }) {
  const current = useSyncExternalStore(
    subscribe,
    () => parseTheme(document.documentElement.dataset.theme),
    () => null,
  );
  return (
    <div role="group" aria-label="Colour theme" className={cn("grid grid-cols-3 gap-0.5 rounded-lg bg-secondary p-0.5", className)}>
      {THEMES.map((theme) => {
        const { label, icon: Icon } = OPTIONS[theme];
        return (
          <button
            key={theme}
            type="button"
            aria-pressed={theme === current}
            onClick={() => choose(theme)}
            className={cn(
              "focus-ring flex min-h-11 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors md:min-h-8",
              theme === current ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-3.5" aria-hidden />
            {label}
          </button>
        );
      })}
    </div>
  );
}
