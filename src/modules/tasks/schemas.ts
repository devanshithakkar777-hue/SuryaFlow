import { z } from "zod";
import { TASK_STATUS_LABELS, type TaskStatus } from "./labels";

export const saveTaskSchema = z.object({
  taskId: z.union([z.uuid(), z.literal("")]),
  applicationId: z.uuid(),
  title: z.string().trim().min(3, "Say what needs doing").max(160, "Use a shorter title"),
  instructions: z.string().trim().max(2000, "Use at most 2000 characters"),
  assigneeId: z.union([z.uuid(), z.literal("")]),
  dueOn: z.union([z.iso.date("Enter a date"), z.literal("")]),
});

export const updateTaskStatusSchema = z
  .object({
    taskId: z.uuid(),
    status: z.enum(Object.keys(TASK_STATUS_LABELS) as [TaskStatus, ...TaskStatus[]], "Choose an update"),
    note: z.string().trim().max(1000, "Use at most 1000 characters"),
  })
  .refine((value) => value.status !== "blocked" || value.note.length > 0, {
    path: ["note"],
    message: "Say what is blocking the task",
  });
