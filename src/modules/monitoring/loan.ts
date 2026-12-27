/** Turns the loan dates staff recorded into the limits that run from them. Pure: no database, no clock. */
import { z } from "zod";

export const loanStepSchema = z.object({
  code: z.enum(["application", "decision", "installation"]),
  label: z.string(),
  official_days: z.number().nullable(),
  internal_days: z.number(),
  source_note: z.string(),
  starts_on: z.string().nullable(),
  done_on: z.string().nullable(),
  is_done: z.boolean(),
});
export type LoanStep = z.infer<typeof loanStepSchema>;

export const LOAN_EVENT_LABELS = {
  applied: "Loan applied for",
  approved: "Loan approved by the bank",
  rejected: "Loan rejected by the bank",
  first_payment: "First loan payment",
} as const;
export type LoanEventKind = keyof typeof LOAN_EVENT_LABELS;

const ORDER = { application: 0, decision: 1, installation: 2 };
const STARTS_WITH = {
  application: "the portal application",
  decision: "the loan application",
  installation: "the first loan payment",
};

export type LoanDeadline = {
  code: LoanStep["code"];
  label: string;
  state: "done" | "not_started" | "running" | "passed";
  doneOn: string | null;
  /** From the scheme rules. Null when no verified limit binds the installer or customer. */
  officialDue: string | null;
  /** The installer's own target. */
  ourTarget: string | null;
  startsWith: string;
  source: string;
};

const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

export function loanDeadlines(steps: LoanStep[], today: string): LoanDeadline[] {
  return [...steps]
    .sort((a, b) => ORDER[a.code] - ORDER[b.code])
    .map((step) => {
      const officialDue = step.starts_on && step.official_days ? addDays(step.starts_on, step.official_days) : null;
      const ourTarget = step.starts_on ? addDays(step.starts_on, step.internal_days) : null;
      const last = officialDue ?? ourTarget;
      return {
        code: step.code,
        label: step.label,
        state: step.is_done ? "done" : !last ? "not_started" : last < today ? "passed" : "running",
        doneOn: step.done_on,
        officialDue,
        ourTarget,
        startsWith: STARTS_WITH[step.code],
        source: step.source_note,
      };
    });
}
