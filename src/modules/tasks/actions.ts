"use server";

import { revalidatePath } from "next/cache";
import { failedForm } from "@/lib/db-error";
import { formText, invalidForm, type FormState } from "@/lib/form-state";
import { createClient } from "@/lib/supabase/server";
import { parseItems, SECTIONS, STARTER_CHECKLISTS, type TemplateItem } from "./checklist";
import { TASK_STATUS_LABELS } from "./labels";
import {
  checklistItemSchema, reviewTaskSchema, saveChecklistSchema, saveTaskSchema, updateTaskStatusSchema,
} from "./schemas";

const TASK_FIELDS = [
  "title", "instructions", "assigneeId", "dueOn", "priority", "category", "evidenceRequired",
  "visitOn", "visitFrom", "visitTo", "checklistId", "reason",
] as const;

export async function saveTask(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, TASK_FIELDS);
  const input = saveTaskSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const { data } = input;
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_task", {
    p_application_id: data.applicationId,
    p_title: data.title,
    p_instructions: data.instructions,
    p_assignee_id: data.assigneeId || undefined,
    p_due_on: data.dueOn || undefined,
    p_id: data.taskId || undefined,
    p_priority: data.priority,
    p_category: data.category,
    p_evidence_required: data.evidenceRequired === "on",
    p_visit_on: data.visitOn || undefined,
    p_visit_from: data.visitFrom || undefined,
    p_visit_to: data.visitTo || undefined,
    p_checklist_id: data.checklistId || undefined,
    p_reason: data.reason || undefined,
    p_expected_version: data.version,
  });
  if (error) return failedForm("Save task", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: data.taskId ? "Task saved." : "Task added." };
}

export async function updateTaskStatus(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["status", "note", "blocker", "outcome"]);
  const input = updateTaskStatusSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const { data } = input;
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_task_status", {
    p_id: data.taskId,
    p_status: data.status,
    p_note: data.note,
    p_blocker: data.status === "blocked" ? data.blocker || undefined : undefined,
    p_outcome: data.outcome,
    p_expected_version: data.version,
  });
  if (error) return failedForm("Update task", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: `Saved as ${TASK_STATUS_LABELS[data.status].toLowerCase()}.` };
}

export async function reviewTask(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["reason"]);
  const input = reviewTaskSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const supabase = await createClient();
  const { error } = await supabase.rpc("review_task", {
    p_id: input.data.taskId,
    p_accept: input.data.decision === "accept",
    p_reason: input.data.reason,
    p_expected_version: input.data.version,
  });
  if (error) return failedForm("Review task", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: input.data.decision === "accept" ? "Work accepted." : "Sent back." };
}

export async function setChecklistItem(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["note"]);
  const input = checklistItemSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_checklist_item", {
    p_item_id: input.data.itemId,
    p_state: input.data.state,
    p_note: input.data.note,
  });
  if (error) return failedForm("Update checklist", error, values);
  revalidatePath("/", "layout");
  return { status: "success" };
}

export async function saveChecklist(_previous: FormState, form: FormData): Promise<FormState> {
  const values = formText(form, ["name", ...SECTIONS]);
  const input = saveChecklistSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidForm(input.error, values);

  const items: TemplateItem[] = SECTIONS.flatMap((section) => parseItems(section, values[section]));
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_checklist_template", {
    p_name: input.data.name,
    p_items: items,
    p_is_active: !input.data.checklistId || input.data.isActive === "on",
    p_id: input.data.checklistId || undefined,
  });
  if (error) return failedForm("Save checklist", error, values);
  revalidatePath("/", "layout");
  return { status: "success", message: "Checklist saved." };
}

export async function addStarterChecklists(): Promise<FormState> {
  const supabase = await createClient();
  for (const { name, items } of STARTER_CHECKLISTS) {
    const { error } = await supabase.rpc("save_checklist_template", { p_name: name, p_items: items });
    if (error) return failedForm("Add starter checklists", error);
  }
  revalidatePath("/", "layout");
  return { status: "success", message: "Two example checklists added." };
}
