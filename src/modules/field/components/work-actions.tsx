"use client";

import { useRef } from "react";
import { TriangleAlert } from "lucide-react";
import { Disclosure } from "@/components/disclosure";
import { FormMessage } from "@/components/form-message";
import { Section } from "@/components/section";
import { SelectField } from "@/components/select-field";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { updateTaskStatus } from "@/modules/tasks/actions";
import { BLOCKER_LABELS, OUTCOME_LABELS, toOptions, type TaskStatus } from "@/modules/tasks/labels";
import { mainAction } from "../work-list";
import { ActionBar } from "./action-bar";

const BIG = "h-12 w-full text-base";

function useUpdate(taskId: string, status: TaskStatus) {
  const [state, action, pending] = useFormAction(updateTaskStatus, idleForm);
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
    <form action={action}>
      {hidden}
      <ActionBar>
        <FormMessage state={state} />
        <Button type="submit" disabled={pending} className={BIG}>
          {pending ? "Saving…" : label}
        </Button>
      </ActionBar>
    </form>
  );
}

function FinishForm({ taskId, missing }: { taskId: string; missing: string[] }) {
  const { state, action, pending, hidden } = useUpdate(taskId, "done");
  const questions = useRef<HTMLFieldSetElement>(null);
  /** Set by the first answer. After that a photo that loads above and moves the page must not cost another tap. */
  const answered = useRef(false);

  /** The button is always on screen. Nobody should send an answer they have not seen, so it first shows the questions. */
  function showQuestionsFirst(event: React.MouseEvent) {
    if (answered.current) return;
    const top = questions.current?.getBoundingClientRect().top ?? 0;
    if (top < window.innerHeight - 200) return;
    event.preventDefault();
    questions.current?.scrollIntoView({ block: "center" });
    questions.current?.querySelector<HTMLInputElement>("input:checked")?.focus({ preventScroll: true });
  }

  return (
    <form action={action} onInput={() => (answered.current = true)} className="space-y-4 p-5" noValidate>
      {hidden}
      {missing.length > 0 && (
        <div className="rounded-lg bg-warning-surface px-3 py-2 text-warning">
          <p className="flex items-center gap-2 font-medium">
            <TriangleAlert className="size-4 shrink-0" aria-hidden />
            Before you finish
          </p>
          <ul className="list-disc pl-11">
            {missing.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </div>
      )}
      <fieldset ref={questions} className="space-y-2">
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
      <ActionBar>
        <FormMessage state={state} />
        <Button type="submit" disabled={pending} onClick={showQuestionsFirst} className={BIG}>
          {pending ? "Saving…" : "Finish and send to office"}
        </Button>
      </ActionBar>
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

/**
 * The updates a technician can make now. The usual next one is a button fixed at the bottom of the
 * screen. The database applies the same rules.
 */
export function WorkActions({ taskId, status, blocker, missing }: Props) {
  const main = mainAction(status);
  if (!main) return null;
  return (
    <>
      {main.status === "done" ? (
        <Section id="update" title="Finish the work">
          <FinishForm taskId={taskId} missing={missing} />
        </Section>
      ) : (
        <StartForm taskId={taskId} label={main.label} />
      )}
      <Section id="problem" title={status === "in_progress" ? "Something else to tell the office" : "Is something in the way?"}>
        <div className="divide-y">
          {status === "in_progress" && (
            <Disclosure label="Add a note">
              <NoteForm taskId={taskId} />
            </Disclosure>
          )}
          <Disclosure label={status === "blocked" ? "Change what is in the way" : "I cannot do this now"}>
            <BlockerForm taskId={taskId} blocker={blocker} />
          </Disclosure>
        </div>
      </Section>
    </>
  );
}
