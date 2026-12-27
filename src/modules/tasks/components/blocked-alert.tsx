"use client";

import { OctagonAlert, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { BlockedTasks } from "../queries";

const CHECK_EVERY_MS = 10_000;
/** Pages whose lists should show a newly blocked task. They hold no half-typed form. */
const LIVE_PAGES = ["/overview", "/tasks"];

/**
 * Tells the office about blocked tasks on whatever page it has open: a count that stays while any
 * task is blocked, and a notice when a new one arrives. In the app only; it sends nothing outside.
 */
export function BlockedAlert() {
  const pathname = usePathname();
  const router = useRouter();
  const [blocked, setBlocked] = useState<BlockedTasks | null>(null);
  const [notice, setNotice] = useState<(BlockedTasks["latest"][number] & { others: number }) | null>(null);
  const seen = useRef<Set<string> | null>(null);
  // Nothing may interrupt a timed evaluation case.
  const paused = pathname.startsWith("/evaluation");

  useEffect(() => {
    if (paused) return;
    let stopped = false;
    async function check() {
      if (document.visibilityState !== "visible") return;
      const response = await fetch("/api/tasks/blocked").catch(() => null);
      // A failed check keeps the last known state; the next one follows shortly.
      if (stopped || !response?.ok || response.redirected) return;
      const next: BlockedTasks = await response.json();
      if (stopped) return;
      const before = seen.current;
      const now = new Set(next.latest.map((task) => task.key));
      // The first check only learns what was already blocked. The count shows those.
      const news = before ? next.latest.filter((task) => !before.has(task.key)) : [];
      seen.current = now;
      setBlocked(next);
      // A notice about a task that is no longer blocked would mislead.
      setNotice((shown) => (shown && now.has(shown.key) ? shown : null));
      if (news.length > 0) {
        setNotice({ ...news[0], others: news.length - 1 });
        if (LIVE_PAGES.includes(pathname)) router.refresh();
      }
    }
    void check();
    const timer = setInterval(check, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [paused, pathname, router]);

  if (paused) return null;
  return (
    <>
      {blocked && blocked.count > 0 && (
        <Link
          href="/tasks?show=blocked"
          aria-label={`${blocked.count} blocked ${blocked.count === 1 ? "task" : "tasks"}`}
          className="focus-ring flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-destructive-surface px-2.5 text-[0.8125rem] font-medium text-destructive"
        >
          <OctagonAlert className="size-4" aria-hidden />
          <span aria-hidden>
            {blocked.count}
            <span className="max-md:hidden"> blocked {blocked.count === 1 ? "task" : "tasks"}</span>
          </span>
        </Link>
      )}
      {/* Outside the header, whose blur would otherwise hold a fixed element inside it. */}
      {blocked &&
        createPortal(
          <div role="status" className="fixed right-4 bottom-4 z-40 w-[min(24rem,calc(100vw-2rem))]">
            {notice && (
              <div className="surface flex items-start gap-3 border-destructive/40 p-4 shadow-raised">
                <OctagonAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">Task blocked: {notice.title}</p>
                  {notice.note && <p className="break-words text-muted-foreground">{notice.note}</p>}
                  {notice.others > 0 && (
                    <p className="text-muted-foreground">
                      And {notice.others} more {notice.others === 1 ? "task" : "tasks"}.
                    </p>
                  )}
                  <Link
                    href={`/applications/${notice.applicationId}#tasks`}
                    onClick={() => setNotice(null)}
                    className="link mt-1 inline-block"
                  >
                    Open the application
                  </Link>
                </div>
                <button
                  type="button"
                  aria-label="Dismiss"
                  onClick={() => setNotice(null)}
                  className="focus-ring flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
