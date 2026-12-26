"use client";

import { useActionState } from "react";
import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SelectField } from "@/components/select-field";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { saveTask } from "../actions";

type Props = {
  applicationId: string;
  people: { value: string; label: string }[];
  task?: { id: string; title: string; instructions: string | null; assignee_id: string | null; due_on: string | null };
};

export function TaskForm({ applicationId, people, task }: Props) {
  const [state, action, pending] = useActionState(saveTask, idleForm);
  const field = (name: string, initial?: string | null) => ({
    id: `${task?.id ?? "new"}-${name}`,
    name,
    defaultValue: state.values?.[name] ?? initial ?? "",
    errors: state.fieldErrors?.[name],
  });
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <input type="hidden" name="applicationId" value={applicationId} />
      <input type="hidden" name="taskId" value={task?.id ?? ""} />
      <div className="sm:col-span-2">
        <FormField {...field("title", task?.title)} label="What needs doing" autoComplete="off" />
      </div>
      <SelectField {...field("assigneeId", task?.assignee_id)} label="Assigned to" placeholder="Nobody yet" options={people} />
      <FormField {...field("dueOn", task?.due_on)} label="Due date" type="date" />
      <div className="sm:col-span-2">
        <TextareaField {...field("instructions", task?.instructions)} label="Instructions (optional)" />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : task ? "Save task" : "Add task"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
