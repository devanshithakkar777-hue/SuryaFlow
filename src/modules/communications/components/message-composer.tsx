"use client";

import { CircleAlert, RotateCcw, TriangleAlert } from "lucide-react";
import { useActionState, useState } from "react";
import { FormMessage } from "@/components/form-message";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { UnsavedChanges } from "@/components/unsaved-changes";
import { idleForm } from "@/lib/form-state";
import { saveReviewedMessage } from "../actions";
import { LANGUAGE_LABELS, UNREVIEWED_LANGUAGES, type MessageCategory, type MessageLanguage } from "../labels";
import { checkMessage } from "../message-check";

type Props = {
  customerId: string;
  applicationId: string | null;
  category: MessageCategory;
  language: MessageLanguage;
  draft: string;
  contactPhone: string | null;
};

/** The draft, ready to edit. It is saved only when a person confirms that they have checked it. */
export function MessageComposer({ customerId, applicationId, category, language, draft, contactPhone }: Props) {
  const [state, action, pending] = useActionState(saveReviewedMessage, idleForm);
  const [text, setText] = useState(draft);
  const [reviewed, setReviewed] = useState(false);
  const [languageChecked, setLanguageChecked] = useState(false);
  const problems = checkMessage(text, contactPhone);
  const blocked = problems.some((problem) => problem.level === "block");
  const needsReader = UNREVIEWED_LANGUAGES.includes(language);

  function change(value: string) {
    setText(value);
    // A confirmation covers the text it was given for, not later edits.
    setReviewed(false);
    setLanguageChecked(false);
  }

  return (
    <form action={action} className="space-y-4 p-5" noValidate>
      <UnsavedChanges />
      <input type="hidden" name="customerId" value={customerId} />
      <input type="hidden" name="applicationId" value={applicationId ?? ""} />
      <input type="hidden" name="category" value={category} />
      <input type="hidden" name="language" value={language} />
      <input type="hidden" name="draft" value={draft} />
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
        {needsReader && (
          <Confirm
            name="languageChecked"
            checked={languageChecked}
            onChange={setLanguageChecked}
            error={state.fieldErrors?.languageChecked?.[0]}
            label={`I read ${LANGUAGE_LABELS[language]} and the wording is correct.`}
          />
        )}
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || blocked}>
          {pending ? "Saving…" : "Save as reviewed"}
        </Button>
        {text !== draft && (
          <Button type="button" variant="ghost" onClick={() => change(draft)}>
            <RotateCcw aria-hidden />
            Undo my edits
          </Button>
        )}
        <FormMessage state={state} />
      </div>
    </form>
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
