"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useState } from "react";
import { SIDEBAR_COOKIE } from "./sidebar-cookie";

/** The desktop navigation rail. Its width is remembered in a cookie, so it does not jump on load. */
export function SidebarFrame({
  initiallyCollapsed,
  children,
}: {
  initiallyCollapsed: boolean;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(initiallyCollapsed);
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const label = collapsed ? "Expand sidebar" : "Collapse sidebar";

  function toggle() {
    document.cookie = `${SIDEBAR_COOKIE}=${collapsed ? "open" : "collapsed"}; path=/; max-age=31536000; samesite=lax`;
    setCollapsed(!collapsed);
  }

  return (
    <aside
      data-collapsed={collapsed}
      className="group/sidebar sticky top-0 z-30 hidden h-dvh w-60 shrink-0 flex-col bg-sidebar text-sidebar-foreground transition-[width] duration-200 data-[collapsed=true]:w-[4.25rem] motion-reduce:transition-none md:flex"
    >
      {children}
      <button
        type="button"
        onClick={toggle}
        aria-expanded={!collapsed}
        aria-label={label}
        title={label}
        className="absolute top-[1.125rem] -right-3 flex size-6 items-center justify-center rounded-full border border-border-strong bg-card text-muted-foreground shadow-card transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon className="size-3.5" aria-hidden />
      </button>
    </aside>
  );
}
