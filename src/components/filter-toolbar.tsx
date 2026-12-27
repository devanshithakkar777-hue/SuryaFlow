"use client";

import Form from "next/form";
import { useEffect, useRef } from "react";

type Props = {
  /** The list to open. Leave it out to stay on this page. */
  action?: string; 
  label: string;
  children: React.ReactNode;
};

/**
 * Filters kept in the address, so a view can be shared and the back button works. A changed list or checkbox
 * applies at once; typed text applies on Enter or with the button. Works without scripts too.
 */
export function FilterToolbar({ action = "", label, children }: Props) {
  const form = useRef<HTMLFormElement>(null);
  const lastChanged = useRef<string | null>(null);

  // A field is replaced when its value in the address changes. Keep the keyboard where it was.
  useEffect(() => {
    if (!lastChanged.current || document.activeElement !== document.body) return;
    form.current?.querySelector<HTMLElement>(`[name="${lastChanged.current}"]`)?.focus();
    lastChanged.current = null;
  });

  return (
    <Form
      ref={form}
      action={action}
      role="search"
      aria-label={label}
      scroll={false}
      onChange={(event) => {
        const field = event.target as unknown as HTMLInputElement | HTMLSelectElement;
        if (field instanceof HTMLSelectElement || field.type === "checkbox") {
          lastChanged.current = field.name;
          form.current?.requestSubmit();
        }
      }}
      className="flex flex-wrap items-end gap-3 border-b px-5 py-4"
    >
      {children}
    </Form>
  );
}
