import { OFFICE_ROLES, type StaffRole } from "@/modules/identity/roles";

/** What an answer is about. "case_or_all" uses a case when one is named or open, and every case otherwise. */
type Needs = "case" | "customer" | "case_or_all" | "all";

type IntentDefinition = {
  /** The question as shown to staff. */
  question: string;
  /** Told to the model so it can recognise the question. */
  meaning: string;
  needs: Needs;
  roles: readonly StaffRole[];
};

export const INTENTS = {
  needs_attention: {
    question: "Which applications need attention today?",
    meaning: "which applications across the workspace need attention or are stuck",
    needs: "all",
    roles: OFFICE_ROLES,
  },
  overdue_applications: {
    question: "Which applications are overdue?",
    meaning: "which applications have passed a deadline, limit or target date, or are close to one. Not tasks",
    needs: "all",
    roles: OFFICE_ROLES,
  },
  stalled_applications: {
    question: "Which applications have stopped moving?",
    meaning: "which applications are stalled, with no progress recorded for a long time",
    needs: "all",
    roles: OFFICE_ROLES,
  },
  case_blockers: {
    question: "Why is this application blocked?",
    meaning: "why one application is blocked, stuck or delayed",
    needs: "case",
    roles: OFFICE_ROLES,
  },
  next_actions: {
    question: "What should we do next?",
    meaning: "what staff should do or review next",
    needs: "case_or_all",
    roles: OFFICE_ROLES,
  },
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
    question: "Which documents are missing for this application?",
    meaning: "which documents one application still lacks, or are rejected or waiting for review",
    needs: "case",
    roles: OFFICE_ROLES,
  },
  open_tasks: {
    question: "What work is still open?",
    meaning: "unfinished or outstanding tasks and work, for one case, for the person asking or everywhere",
    needs: "case_or_all",
    roles: OFFICE_ROLES,
  },
  overdue_tasks: {
    question: "Which of my tasks are overdue?",
    meaning: "tasks past their due date, for one case, for the person asking or everywhere",
    needs: "case_or_all",
    roles: OFFICE_ROLES,
  },
  team_work: {
    question: "How is work shared across the team?",
    meaning: "the workload of the team, or what one named colleague or technician is working on or has been given",
    needs: "all",
    roles: OFFICE_ROLES,
  },
  upcoming_visits: {
    question: "Which site visits are coming up?",
    meaning: "planned visits to customer sites, for everyone, one technician, one customer or the person asking",
    needs: "case_or_all",
    roles: OFFICE_ROLES,
  },
  customer_draft: {
    question: "Draft a customer update",
    meaning: "write or draft a message to a customer",
    needs: "case",
    roles: OFFICE_ROLES,
  },
} as const satisfies Record<string, IntentDefinition>;

export type Intent = keyof typeof INTENTS;
export const INTENT_NAMES = Object.keys(INTENTS) as [Intent, ...Intent[]];
export const definitionOf = (intent: Intent): IntentDefinition => INTENTS[intent];

/** How the questions are grouped on the page. Together the groups hold every question once. */
export const INTENT_GROUPS: { title: string; intents: Intent[] }[] = [
  { title: "All applications", intents: ["needs_attention", "overdue_applications", "stalled_applications", "next_actions"] },
  {
    title: "One application or customer",
    intents: ["application_summary", "case_blockers", "missing_documents", "customer_summary", "customer_draft"],
  },
  { title: "Work and visits", intents: ["open_tasks", "overdue_tasks", "team_work", "upcoming_visits"] },
];

/** Questions about someone's work. A name in one can be a colleague or a customer, and code looks up both. */
const ABOUT_WORK: ReadonlySet<Intent> = new Set(["open_tasks", "overdue_tasks", "team_work", "upcoming_visits"]);
export const isAboutWork = (intent: Intent) => ABOUT_WORK.has(intent);

/** Questions this role can ask. */
export function suggestedIntents(role: StaffRole): { intent: Intent; question: string }[] {
  return INTENT_NAMES.filter((intent) => definitionOf(intent).roles.includes(role)).map((intent) => ({ intent, question: INTENTS[intent].question }));
}
