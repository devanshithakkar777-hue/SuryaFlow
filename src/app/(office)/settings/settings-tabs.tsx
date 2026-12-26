"use client";

import { usePathname } from "next/navigation";
import { LinkTabs } from "@/components/link-tabs";

export function SettingsTabs({ tabs }: { tabs: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <div className="mb-6 flex">
      <LinkTabs label="Settings" tabs={tabs.map((tab) => ({ ...tab, active: pathname === tab.href }))} />
    </div>
  );
}
