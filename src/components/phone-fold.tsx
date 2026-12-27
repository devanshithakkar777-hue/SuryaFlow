"use client";

import { useState } from "react";

/**
 * Holds a long list. On a phone it starts with the rows that matter now, and a button
 * brings the rows marked with PHONE_EXTRA.
 */
export function PhoneFold({ label, children }: { label: string; children: React.ReactNode }) {
  const [folded, setFolded] = useState(true);
  return (
    <div data-folded={folded ? "" : undefined} className="group/fold">
      {children}
      {folded && (
        <button
          type="button"
          onClick={() => setFolded(false)}
          // The last visible row can have a line of its own, which this one covers.
          className="relative -mt-px flex min-h-11 w-full items-center justify-center border-t font-medium text-primary outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:hidden"
        >
          {label}
        </button>
      )}
    </div>
  );
}
