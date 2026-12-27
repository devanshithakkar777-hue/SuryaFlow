"use client";

import { Bell } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { HeaderLink } from "@/components/shell/header-link";

const CHECK_EVERY_MS = 60_000;

/** The way to the action centre, with the number of unread messages. Asks again on every page and each minute. */
export function ActionCentreLink() {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  // Nothing may interrupt a timed evaluation case.
  const paused = pathname.startsWith("/evaluation");

  useEffect(() => {
    if (paused) return;
    let stopped = false;
    async function check() {
      if (document.visibilityState !== "visible") return;
      const response = await fetch("/api/notifications").catch(() => null);
      // A failed check keeps the last known number; the next one follows.
      if (stopped || !response?.ok || response.redirected) return;
      const body: { unread: number } = await response.json();
      if (!stopped) setUnread(body.unread);
    }
    void check();
    const timer = setInterval(check, CHECK_EVERY_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [paused, pathname]);

  if (paused) return null;
  return <HeaderLink href="/action-centre" label="Unread updates" count={unread} icon={Bell} />;
}
