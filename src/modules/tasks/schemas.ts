import { z } from "zod";
import {
  BLOCKER_LABELS, CATEGORY_LABELS, OUTCOME_LABELS, PRIORITY_LABELS, TASK_STATUS_LABELS, type TaskStatus,
} from "./labels";

const keys = <T extends string>(labels: Record<T, string>) => Object.keys(labels) as [T, ...T[]];
const optional = <T extends z.ZodType>(schema: T) => z.union([schema, z.literal("")]).optional();
const time = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Enter a time");
/** Lets a form notice that someone else changed the task while it was open. */
const version = z.coerce.number().int().positive().optional();

export const saveTaskSchema = z
  .object({
    taskId: z.union([z.uuid(), z.literal("")]),
    applicationId: z.uuid(),
    title: z.string().trim().min(3, "Say what needs doing").max(160, "Use a shorter title"),
    instructions: z.string().trim().max(2000, "Use at most 2000 characters"),
    assigneeId: z.union([z.uuid(), z.literal("")]),
    dueOn: z.union([z.iso.date("Enter a date"), z.literal("")]),
    priority: z.enum(keys(PRIORITY_LABELS)),
    category: z.enum(keys(CATEGORY_LABELS)),
    evidenceRequired: z.literal("on").optional(),
    visitOn: optional(z.iso.date("Enter a date")),
    visitFrom: optional(time),
    visitTo: optional(time),
    checklistId: optional(z.uuid()),
    reason: z.string().trim().max(500, "Use at most 500 characters").optional(),
    version,
  })
  .refine((value) => !(value.visitFrom || value.visitTo) || value.visitOn, {
    path: ["visitOn"],
    message: "Choose the day of the visit",
  })
  .refine((value) => !value.visitTo || (value.visitFrom && value.visitTo > value.visitFrom), {
    path: ["visitTo"],
    message: "The visit must end after it starts",
  });

export const updateTaskStatusSchema = z
  .object({
    taskId: z.uuid(),
    status: z.enum(keys(TASK_STATUS_LABELS) as [TaskStatus, ...TaskStatus[]], "Choose an update"),
    note: z.string().trim().max(1000, "Use at most 1000 characters").default(""),
    blocker: optional(z.enum(keys(BLOCKER_LABELS))),
    outcome: z.enum(keys(OUTCOME_LABELS)).optional(),
    version,
  })
  .refine((value) => value.status !== "blocked" || value.note.length >= 3, {
    path: ["note"],
    message: "Say what is blocking the task",
  })
  .refine((value) => value.outcome !== "follow_up" || value.note.length > 0, {
    path: ["note"],
    message: "Say what still needs doing",
  });

export const reviewTaskSchema = z
  .object({
    taskId: z.uuid(),
    decision: z.enum(["accept", "return"]),
    // Not on the form when the application is closed.
    reason: z.string().trim().max(500, "Use at most 500 characters").default(""),
    version,
  })
  .refine((value) => value.decision === "accept" || value.reason.length >= 3, {
    path: ["reason"],
    message: "Say what needs to be done again",
  });

export const checklistItemSchema = z
  .object({
    itemId: z.uuid(),
    state: z.enum(["todo", "done", "not_needed"]),
    note: z.string().trim().max(300, "Use at most 300 characters").default(""),
  })
  .refine((value) => value.state !== "not_needed" || value.note.length >= 3, {
    path: ["note"],
    message: "Say why it is not needed",
  });

export const saveChecklistSchema = z.object({
  checklistId: z.union([z.uuid(), z.literal("")]),
  name: z.string().trim().min(3, "Give the checklist a name").max(80, "Use a shorter name"),
  isActive: z.literal("on").optional(),
});
