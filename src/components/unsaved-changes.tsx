"use client";

import { useEffect, useRef } from "react";

/**
 * Put it inside a form. While the form holds changes that were not submitted, the browser asks before the tab is
 * closed or reloaded. It does not cover links inside the app.
 */
export function UnsavedChanges() {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = marker.current?.closest("form");
    if (!form) return;
    let changed = false;
    const mark = () => {
      changed = true;
    };
    const clear = () => {
      changed = false;
    };
    const ask = (event: BeforeUnloadEvent) => {
      if (changed) event.preventDefault();
    };
    form.addEventListener("input", mark);
    form.addEventListener("submit", clear);
    window.addEventListener("beforeunload", ask);
    return () => {
      form.removeEventListener("input", mark);
      form.removeEventListener("submit", clear);
      window.removeEventListener("beforeunload", ask);
    };
  }, []);
  return <span ref={marker} hidden />;
}
