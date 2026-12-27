"use client";

import { useActionState } from "react";
import { Disclosure } from "@/components/disclosure";
import { FormMessage } from "@/components/form-message";
import { SelectField } from "@/components/select-field";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { updateTaskStatus } from "@/modules/tasks/actions";
import { BLOCKER_LABELS, OUTCOME_LABELS, toOptions, type TaskStatus } from "@/modules/tasks/labels";
import { mainAction } from "../work-list";

const BIG = "h-12 w-full text-base";

function useUpdate(taskId: string, status: TaskStatus) {
  const [state, action, pending] = useActionState(updateTaskStatus, idleForm);
  const hidden = (
    <>
      <input type="hidden" name="taskId" value={taskId} />
      <input type="hidden" name="status" value={status} />
    </>
  );
  return { state, action, pending, hidden };
}

/** Starts or resumes work with one tap. */
function StartForm({ taskId, label }: { taskId: string; label: string }) {
  const { state, action, pending, hidden } = useUpdate(taskId, "in_progress");
  return (
    <form action={action} className="space-y-3 p-5">
      {hidden}
      <Button type="submit" disabled={pending} className={BIG}>
        {pending ? "Saving…" : label}
      </Button>
      <FormMessage state={state} />
    </form>
  );
}

function FinishForm({ taskId, missing }: { taskId: string; missing: string[] }) {
  const { state, action, pending, hidden } = useUpdate(taskId, "done");
  return (
    <form action={action} className="space-y-4 p-5" noValidate>
      {hidden}
      {missing.length > 0 && (
        <div className="rounded-lg bg-warning-surface px-3 py-2 text-warning">
          <p className="font-medium">Before you finish</p>
          <ul className="list-disc pl-5">
            {missing.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </div>
      )}
      <fieldset className="space-y-2">
        <legend className="mb-1.5 font-medium">How did it go?</legend>
        {toOptions(OUTCOME_LABELS).map(({ value, label }) => (
          <label
            key={value}
            className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border bg-card px-3 has-checked:border-primary has-checked:bg-success-surface"
          >
            <input
              type="radio"
              name="outcome"
              value={value}
              defaultChecked={(state.values?.outcome || "completed") === value}
              className="size-5 accent-primary"
            />
            {label}
          </label>
        ))}
      </fieldset>
      <TextareaField
        id="finish-note"
        name="note"
        label="What you did and saw"
        hint="Needed if another visit or fix is required."
        rows={3}
        defaultValue={state.values?.note}
        errors={state.fieldErrors?.note}
      />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending} className={BIG}>
        {pending ? "Saving…" : "Finish and send to office"}
      </Button>
    </form>
  );
}

function BlockerForm({ taskId, blocker }: { taskId: string; blocker: string | null }) {
  const { state, action, pending, hidden } = useUpdate(taskId, "blocked");
  return (
    <form action={action} className="space-y-4" noValidate>
      {hidden}
      <SelectField
        id="blocker"
        name="blocker"
        label="What is in the way?"
        options={toOptions(BLOCKER_LABELS)}
        defaultValue={state.values?.blocker || blocker || undefined}
        errors={state.fieldErrors?.blocker}
        className="h-11"
      />
      <TextareaField
        id="blocker-note"
        name="note"
        label="Tell the office what happened"
        rows={3}
        defaultValue={state.values?.note}
        errors={state.fieldErrors?.note}
      />
      <p className="text-xs text-muted-foreground">
        The office sees this in SuryaFlow. For anything urgent or unsafe, call them too.
      </p>
      <FormMessage state={state} />
      <Button type="submit" variant="outline" disabled={pending} className={BIG}>
        {pending ? "Saving…" : "Report to office"}
      </Button>
    </form>
  );
}

function NoteForm({ taskId }: { taskId: string }) {
  const { state, action, pending, hidden } = useUpdate(taskId, "in_progress");
  return (
    <form action={action} className="space-y-4" noValidate>
      {hidden}
      <TextareaField
        id="work-note"
        name="note"
        label="Note"
        required
        rows={3}
        defaultValue={state.values?.note}
        errors={state.fieldErrors?.note}
      />
      <FormMessage state={state} />
      <Button type="submit" variant="outline" disabled={pending} className={BIG}>
        {pending ? "Saving…" : "Save note"}
      </Button>
    </form>
  );
}

type Props = { taskId: string; status: TaskStatus; blocker: string | null; /** What still stops the task from being finished. */ missing: string[] };

/** The updates a technician can make now, with the usual next one first. The database applies the same rules. */
export function WorkActions({ taskId, status, blocker, missing }: Props) {
  const main = mainAction(status);
  if (!main) return null;
  return (
    <>
      {main.status === "done" ? (
        <FinishForm taskId={taskId} missing={missing} />
      ) : (
        <StartForm taskId={taskId} label={main.label} />
      )}
      <div className="divide-y border-t">
        {status === "in_progress" && (
          <Disclosure label="Add a note">
            <NoteForm taskId={taskId} />
          </Disclosure>
        )}
        <Disclosure label={status === "blocked" ? "Change what is in the way" : "I cannot do this now"}>
          <BlockerForm taskId={taskId} blocker={blocker} />
        </Disclosure>
      </div>
    </>
  );
}
