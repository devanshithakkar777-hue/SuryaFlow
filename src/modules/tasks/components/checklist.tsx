"use client";

import { Check, CircleSlash } from "lucide-react";
import { FormMessage } from "@/components/form-message";
import { Section } from "@/components/section";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { cn } from "@/lib/utils";
import { setChecklistItem } from "../actions";
import { SECTION_LABELS } from "../labels";
import type { TaskDetail } from "../queries";

type Item = TaskDetail["checklist"][number];

function ChecklistItem({ item, canChange }: { item: Item; canChange: boolean }) {
  const [state, action, pending] = useFormAction(setChecklistItem, idleForm);
  const done = item.state === "done";
  const skipped = item.state === "not_needed";
  const mark = (
    <span
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-md border",
        done ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card",
      )}
      aria-hidden
    >
      {done && <Check className="size-4" />}
      {skipped && <CircleSlash className="size-4 text-muted-foreground" />}
    </span>
  );
  const text = (
    <span className="min-w-0 flex-1 text-left">
      {item.label}
      {!item.is_required && <span className="text-muted-foreground"> (optional)</span>}
      {skipped && <span className="block text-xs text-muted-foreground">Not needed: {item.note}</span>}
    </span>
  );
  if (!canChange) {
    return (
      <li className="flex min-h-12 items-center gap-3 px-5 py-2">
        {mark}
        {text}
        <span className="sr-only">{done ? "Done" : skipped ? "Not needed" : "Not done"}</span>
      </li>
    );
  }
  return (
    <li>
      <form action={action}>
        <input type="hidden" name="itemId" value={item.id} />
        <input type="hidden" name="state" value={item.state === "todo" ? "done" : "todo"} />
        <button
          type="submit"
          role="checkbox"
          aria-checked={done ? true : skipped ? "mixed" : false}
          disabled={pending}
          className="flex min-h-12 w-full items-center gap-3 px-5 py-2 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:opacity-60"
        >
          {mark}
          {text}
        </button>
      </form>
      {item.state === "todo" && (
        <details className="px-5 pb-2 pl-14 text-xs">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-muted-foreground underline underline-offset-4">
            Not needed here
          </summary>
          <form action={action} className="space-y-2 pb-2" noValidate>
            <input type="hidden" name="itemId" value={item.id} />
            <input type="hidden" name="state" value="not_needed" />
            <TextareaField
              id={`${item.id}-note`}
              name="note"
              label="Why not?"
              defaultValue={state.values?.note}
              errors={state.fieldErrors?.note}
            />
            <Button type="submit" variant="outline" disabled={pending} className="h-11">
              {pending ? "Saving…" : "Mark as not needed"}
            </Button>
          </form>
        </details>
      )}
      {state.status === "error" && !state.fieldErrors && (
        <div className="px-5 pb-3">
          <FormMessage state={state} />
        </div>
      )}
    </li>
  );
}

/** The installer's own working list. It says so, because it is not an official approval. */
export function Checklist({ items, canChange }: { items: Item[]; canChange: boolean }) {
  if (items.length === 0) return null;
  const settled = items.filter((item) => item.state !== "todo").length;
  const sections = (Object.keys(SECTION_LABELS) as (keyof typeof SECTION_LABELS)[])
    .map((key) => ({ key, items: items.filter((item) => item.section === key) }))
    .filter((section) => section.items.length > 0);
  return (
    <Section id="checklist" title="Checklist" note={`${settled} of ${items.length} done`}>
      <progress
        aria-label="Checklist progress"
        value={settled}
        max={items.length}
        className="block h-1.5 w-full appearance-none [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-secondary [&::-webkit-progress-value]:bg-primary"
      />
      {sections.map((section) => (
        <div key={section.key}>
          <h3 className="px-5 pt-4 pb-1 text-xs font-medium text-muted-foreground">{SECTION_LABELS[section.key]}</h3>
          <ul>
            {section.items.map((item) => (
              <ChecklistItem key={item.id} item={item} canChange={canChange} />
            ))}
          </ul>
        </div>
      ))}
      <p className="border-t px-5 py-3 text-xs text-muted-foreground">
        Our own working list. It is not a government or DISCOM approval.
      </p>
    </Section>
  );
}
