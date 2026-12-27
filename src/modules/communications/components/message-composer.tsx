"use client";

import { CircleAlert, RotateCcw, ScanText, TriangleAlert } from "lucide-react";
import { useState, useTransition } from "react";
import { FormMessage } from "@/components/form-message";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { UnsavedChanges } from "@/components/unsaved-changes";
import { idleForm } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";
import { discardWording, saveReviewedMessage, suggestWording, type WordingSuggestion } from "../actions";
import type { MessageCategory, MessageLanguage } from "../labels";
import { checkMessage } from "../message-check";

type Props = {
  customerId: string;
  applicationId: string | null;
  category: MessageCategory;
  language: MessageLanguage;
  draft: string;
  contactPhone: string | null;
  /** Whether AI may word this message: English, with enough recorded facts. */
  canSuggest: boolean;
};
/** What the person started from. */
type Start = { text: string; runId: string };

/** The draft, ready to edit. It is saved only when a person confirms that they have checked it. */
export function MessageComposer({ customerId, applicationId, category, language, draft, contactPhone, canSuggest }: Props) {
  const [state, action, pending] = useFormAction(saveReviewedMessage, idleForm);
  const [start, setStart] = useState<Start>({ text: draft, runId: "" });
  const [text, setText] = useState(draft);
  const [reviewed, setReviewed] = useState(false);
  const problems = checkMessage(text, contactPhone);
  const blocked = problems.some((problem) => problem.level === "block");

  function change(value: string) {
    setText(value);
    // A confirmation covers the text it was given for, not later edits.
    setReviewed(false);
  }

  function startFrom(next: Start) {
    setStart(next);
    change(next.text);
  }

  return (
    <form action={action} className="space-y-4 p-5" noValidate>
      <UnsavedChanges />
      <input type="hidden" name="customerId" value={customerId} />
      <input type="hidden" name="applicationId" value={applicationId ?? ""} />
      <input type="hidden" name="category" value={category} />
      <input type="hidden" name="language" value={language} />
      <input type="hidden" name="draft" value={draft} />
      <input type="hidden" name="aiRunId" value={start.runId} />
      <input type="hidden" name="aiText" value={start.runId && start.text} />
      {applicationId && canSuggest && (
        <WordingHelp
          applicationId={applicationId}
          category={category}
          inUse={start.runId !== ""}
          hasEdits={text !== start.text}
          onUse={startFrom}
          onTemplate={() => startFrom({ text: draft, runId: "" })}
        />
      )}
      <TextareaField
        name="body"
        label="Message"
        lang={language}
        rows={16}
        maxLength={2000}
        value={text}
        onChange={(event) => change(event.target.value)}
        errors={state.fieldErrors?.body}
        hint={`${text.length} of 2,000 characters. SuryaFlow does not send messages.`}
      />
      <div aria-live="polite">
        {problems.length > 0 && (
          <ul className="space-y-1.5">
            {problems.map((problem) => {
              const Icon = problem.level === "block" ? CircleAlert : TriangleAlert;
              return (
                <li
                  key={problem.text}
                  className={`flex items-start gap-2 ${problem.level === "block" ? "text-destructive" : "text-warning"}`}
                >
                  <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {problem.text}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <fieldset className="space-y-1 border-t pt-4">
        <legend className="sr-only">Your review</legend>
        <Confirm
          name="reviewed"
          checked={reviewed}
          onChange={setReviewed}
          error={state.fieldErrors?.reviewed?.[0]}
          label="I have read this message and it matches the record."
        />
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || blocked}>
          {pending ? "Saving…" : "Save as reviewed"}
        </Button>
        {text !== start.text && (
          <Button type="button" variant="ghost" onClick={() => change(start.text)}>
            <RotateCcw aria-hidden />
            Undo my edits
          </Button>
        )}
        <FormMessage state={state} />
      </div>
    </form>
  );
}

type WordingProps = {
  applicationId: string;
  category: MessageCategory;
  inUse: boolean;
  hasEdits: boolean;
  onUse: (start: Start) => void;
  onTemplate: () => void;
};

/** Offers AI wording beside the template. Nothing changes until the person chooses it. */
function WordingHelp({ applicationId, category, inUse, hasEdits, onUse, onTemplate }: WordingProps) {
  const [suggestion, setSuggestion] = useState<WordingSuggestion | null>(null);
  const [pending, startTransition] = useTransition();

  const ask = () =>
    startTransition(async () => {
      const failed: WordingSuggestion = { ok: false, message: "The AI wording could not be made. Use the template." };
      setSuggestion(await suggestWording(applicationId, category).catch(() => failed));
    });

  if (inUse) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-ai-surface px-4 py-3">
        <p className="flex items-start gap-2 text-ai">
          <ScanText className="mt-0.5 size-4 shrink-0" aria-hidden />
          Suggested by AI from the recorded facts. Read every line before you confirm.
        </p>
        <Button type="button" variant="outline" size="sm" onClick={onTemplate}>
          Back to the template
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-3" aria-live="polite">
      {suggestion?.ok ? (
        <div className="space-y-3 rounded-lg bg-ai-surface p-4">
          <p className="flex items-center gap-2 font-medium text-ai">
            <ScanText className="size-4 shrink-0" aria-hidden />
            Suggested by AI, not checked
          </p>
          <p className="leading-relaxed break-words whitespace-pre-wrap">{suggestion.text}</p>
          {hasEdits && <p className="text-xs text-warning">Using this replaces your edits.</p>}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onUse(suggestion);
                setSuggestion(null);
              }}
            >
              Use this wording
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                void discardWording(suggestion.runId);
                setSuggestion(null);
              }}
            >
              Keep my text
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" size="sm" onClick={ask} disabled={pending}>
            <ScanText aria-hidden />
            {pending ? "Wording the facts…" : "Suggest wording with AI"}
          </Button>
          <p className="text-xs text-muted-foreground">
            {suggestion ? suggestion.message : "AI gets the stage and document names, not the customer's name or number."}
          </p>
        </div>
      )}
    </div>
  );
}

type ConfirmProps = {
  name: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
};

function Confirm({ name, label, checked, onChange, error }: ConfirmProps) {
  return (
    <div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 md:min-h-8">
        <input
          type="checkbox"
          name={name}
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${name}-error` : undefined}
          className="size-4 shrink-0 accent-primary"
        />
        {label}
      </label>
      {error && (
        <p id={`${name}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
