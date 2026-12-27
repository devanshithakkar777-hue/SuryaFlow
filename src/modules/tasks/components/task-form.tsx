"use client";

import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SelectField } from "@/components/select-field";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { saveTask } from "../actions";
import { CATEGORY_LABELS, PRIORITY_LABELS, toOptions } from "../labels";
import type { TaskDetail } from "../queries";

type Option = { value: string; label: string };
type Props = {
  applicationId: string;
  people: Option[];
  checklists?: Option[];
  task?: Omit<TaskDetail, "files" | "events">;
  /** Starting values for a new task. The person can change them before saving. */
  suggested?: { title: string; assigneeId: string | null };
};

/** Adds a task, or changes one. A change needs a reason when it affects work that is under way or late. */
export function TaskForm({ applicationId, people, checklists = [], task, suggested }: Props) {
  const [state, action, pending] = useFormAction(saveTask, idleForm);
  const field = (name: string, initial?: string | null) => ({
    id: `${task?.id ?? "new"}-${name}`,
    name,
    defaultValue: state.values?.[name] ?? initial ?? "",
    errors: state.fieldErrors?.[name],
  });
  const evidence = state.values ? state.values.evidenceRequired === "on" : (task?.evidence_required ?? false);
  // Someone who has left stays selected until another person is chosen.
  const holder = task ? task.assignee_id : suggested?.assigneeId;
  const choices =
    holder && !people.some((person) => person.value === holder)
      ? [{ value: holder, label: "Current person (access is off)" }, ...people]
      : people;
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <input type="hidden" name="applicationId" value={applicationId} />
      <input type="hidden" name="taskId" value={task?.id ?? ""} />
      {task && <input type="hidden" name="version" value={task.version} />}
      <div className="sm:col-span-2">
        <FormField {...field("title", task?.title ?? suggested?.title)} label="What needs doing" autoComplete="off" />
      </div>
      <SelectField {...field("assigneeId", holder)} label="Assigned to" placeholder="Nobody yet" options={choices} />
      <FormField {...field("dueOn", task?.due_on)} label="Finish by" type="date" />
      <SelectField {...field("category", task?.category ?? "other")} label="Type of work" options={toOptions(CATEGORY_LABELS)} />
      <SelectField {...field("priority", task?.priority ?? "normal")} label="Priority" options={toOptions(PRIORITY_LABELS)} />
      <fieldset className="grid gap-4 sm:col-span-2 sm:grid-cols-3">
        <legend className="mb-1.5 font-medium">Planned visit (optional)</legend>
        <FormField {...field("visitOn", task?.visit_on)} label="Visit day" type="date" />
        <FormField {...field("visitFrom", task?.visit_from?.slice(0, 5))} label="From" type="time" />
        <FormField {...field("visitTo", task?.visit_to?.slice(0, 5))} label="To" type="time" />
      </fieldset>
      <div className="sm:col-span-2">
        <TextareaField {...field("instructions", task?.instructions)} label="Instructions (optional)" />
      </div>
      {checklists.length > 0 && (task?.checklist.length ?? 0) === 0 && (
        <SelectField {...field("checklistId")} label="Checklist (optional)" placeholder="No checklist" options={checklists} />
      )}
      <label className="flex min-h-11 items-center gap-2.5 sm:self-end">
        <input
          key={String(evidence)}
          type="checkbox"
          name="evidenceRequired"
          defaultChecked={evidence}
          className="size-4 accent-primary"
        />
        Needs a photo or file to finish
      </label>
      {task && (
        <div className="sm:col-span-2">
          <FormField
            {...field("reason")}
            label="Reason for the change"
            hint="Needed to hand over started work or to postpone a late task."
          />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : task ? "Save task" : "Add task"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
