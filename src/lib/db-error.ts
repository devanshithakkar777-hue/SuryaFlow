import type { FormState } from "./form-state";

type DbError = { code: string; message: string };

/**
 * Turns a failed database call into a form message. Rules raised by our own functions use the
 * default code P0001 and are written for staff; anything else is logged and kept out of the page.
 */
export function failedForm(action: string, error: DbError, values?: Record<string, string>): FormState {
  if (error.code === "P0001") return { status: "error", message: error.message, values };
  if (error.code === "42501") {
    return { status: "error", message: "You do not have access to do that. Reload the page.", values };
  }
  console.error(`${action} failed`, error.code, error.message);
  return { status: "error", message: "That could not be saved. Try again.", values };
}
