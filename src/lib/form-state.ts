import { z } from "zod";

export type FormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Partial<Record<string, string[]>>;
  /** Echoed back so a failed submit does not clear the form. Never holds passwords. */
  values?: Record<string, string>;
};

export const idleForm: FormState = { status: "idle" };

export function invalidForm(error: z.ZodError, values?: Record<string, string>): FormState {
  return {
    status: "error",
    message: "Check the highlighted fields.",
    fieldErrors: z.flattenError(error).fieldErrors,
    values,
  };
}
