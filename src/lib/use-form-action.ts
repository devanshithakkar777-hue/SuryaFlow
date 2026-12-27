"use client";

import { useActionState } from "react";
import type { FormState } from "./form-state";

const UNREACHABLE = "The server could not be reached, so this may not be saved. Check your connection and try again.";

/**
 * useActionState for a form that saves. Without a connection the browser throws, which would replace the whole
 * page with the error screen. Here the form stays, with what was typed. Redirects and server faults pass through.
 */
export function useFormAction<S extends FormState>(
  action: (previous: Awaited<S>, form: FormData) => S | Promise<S>,
  initial: Awaited<S>,
) {
  return useActionState<S, FormData>(async (previous, form) => {
    try {
      return await action(previous, form);
    } catch (error) {
      // fetch reports a lost connection as a TypeError.
      if (!(error instanceof TypeError)) throw error;
      return { status: "error", message: UNREACHABLE, values: typedText(form) } as S;
    }
  }, initial);
}

/** Everything typed or chosen, except passwords and files. */
export function typedText(form: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [name, value] of form) if (typeof value === "string" && !/password/i.test(name)) values[name] = value;
  return values;
}
