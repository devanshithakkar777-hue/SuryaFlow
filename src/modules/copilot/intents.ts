import { OFFICE_ROLES, type StaffRole } from "@/modules/identity/roles";

/** What an answer is about. "case_or_all" uses a case when one is named or open, and the whole workspace otherwise. */
type Needs = "case" | "customer" | "case_or_all";

type IntentDefinition = {
  /** The question as shown to staff. */
  question: string;
  /** Told to the model so it can recognise the question. */
  meaning: string;
  needs: Needs;
  roles: readonly StaffRole[];
  /** Set when the answer depends on something not built yet. Shown to staff. */
  waitingFor?: string;
};

export const INTENTS = {
  application_summary: {
    question: "Summarise this application",
    meaning: "an overview or current status of one application, case or installation",
    needs: "case",
    roles: OFFICE_ROLES,
  },
  customer_summary: {
    question: "Summarise this customer",
    meaning: "an overview of one customer across all of their applications",
    needs: "customer",
    roles: OFFICE_ROLES,
  },
  missing_documents: {
    question: "Which documents are missing for this case?",
    meaning: "which documents one application still lacks, or are rejected or waiting for review",
    needs: "case",
    roles: OFFICE_ROLES,
  },
  open_tasks: {
    question: "What work is still open?",
    meaning: "unfinished or outstanding tasks and work, for one case or everywhere",
    needs: "case_or_all",
    roles: OFFICE_ROLES,
  },
  overdue_tasks: {
    question: "Which of my tasks are overdue?",
    meaning: "tasks past their due date, for one case, for the person asking or everywhere",
    needs: "case_or_all",
    roles: OFFICE_ROLES,
  },
  needs_attention: {
    question: "Which applications need attention today?",
    meaning: "which applications across the workspace need attention or are stuck",
    needs: "case_or_all",
    roles: OFFICE_ROLES,
    waitingFor: "The overview page lists the applications that need attention.",
  },
  case_blockers: {
    question: "Why is this application blocked?",
    meaning: "why one application is blocked, stuck or delayed",
    needs: "case",
    roles: OFFICE_ROLES,
    waitingFor: "The application page shows the reasons recorded for a case.",
  },
  next_actions: {
    question: "What should we do next?",
    meaning: "what staff should do or review next",
    needs: "case_or_all",
    roles: OFFICE_ROLES,
    waitingFor: "The overview page lists the most urgent cases first.",
  },
  customer_draft: {
    question: "Draft a customer update",
    meaning: "write or draft a message to a customer",
    needs: "case",
    roles: OFFICE_ROLES,
    waitingFor: "The application page has a customer update you can edit and copy.",
  },
} as const satisfies Record<string, IntentDefinition>;

export type Intent = keyof typeof INTENTS;
export const INTENT_NAMES = Object.keys(INTENTS) as [Intent, ...Intent[]];
export const definitionOf = (intent: Intent): IntentDefinition => INTENTS[intent];

/** Questions this role can ask and get an answer to today. */
export function suggestedIntents(role: StaffRole): { intent: Intent; question: string }[] {
  return INTENT_NAMES.filter((intent) => {
    const { roles, waitingFor } = definitionOf(intent);
    return roles.includes(role) && !waitingFor;
  }).map((intent) => ({ intent, question: INTENTS[intent].question }));
}
