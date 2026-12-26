"use server";

import { revalidatePath } from "next/cache";
import { failedForm } from "@/lib/db-error";
import { formText, invalidForm, type FormState } from "@/lib/form-state";
import { createClient } from "@/lib/supabase/server";
import { TASK_STATUS_LABELS } from "./labels";
import { saveTaskSchema, updateTaskStatusSchema } from "./schemas";

export async function saveTask(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["title", "instructions", "assigneeId", "dueOn"]);
  const input = saveTaskSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_task", {
    p_application_id: input.data.applicationId,
    p_title: input.data.title,
    p_instructions: input.data.instructions,
    p_assignee_id: input.data.assigneeId || undefined,
    p_due_on: input.data.dueOn || undefined,
    p_id: input.data.taskId || undefined,
  });
  if (error) return failedForm("Save task", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: input.data.taskId ? "Task saved." : "Task added." };
}

export async function updateTaskStatus(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["status", "note"]);
  const input = updateTaskStatusSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_task_status", {
    p_id: input.data.taskId,
    p_status: input.data.status,
    p_note: input.data.note,
  });
  if (error) return failedForm("Update task", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: `Saved as ${TASK_STATUS_LABELS[input.data.status].toLowerCase()}.` };
}
