"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { LinkTabs } from "@/components/link-tabs";

export function SettingsTabs({ tabs }: { tabs: { href: string; label: string }[] }) {
  const pathname = usePathname();
  const row = useRef<HTMLDivElement>(null);
  // On a phone the row is wider than the screen, so bring the open tab into view.
  useEffect(() => {
    row.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);
  return (
    <div ref={row} className="mb-6 flex">
      <LinkTabs label="Settings" tabs={tabs.map((tab) => ({ ...tab, active: pathname === tab.href || pathname.startsWith(`${tab.href}/`) }))} />
    </div>
  );
}
