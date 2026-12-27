"use client";

import { useState } from "react";
import { FormMessage } from "@/components/form-message";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { idleForm, type FormState } from "@/lib/form-state";
import { formatDateTime } from "@/lib/format";
import { useFormAction } from "@/lib/use-form-action";
import { addCustomerNote } from "../actions";
import type { CustomerRecords } from "../records";

const SHOWN = 3;

/** Notes about the person, for the office only. */
export function CustomerNotes({ customerId, notes }: { customerId: string; notes: CustomerRecords["notes"] }) {
  // One id for each note, so sending the form twice saves it once.
  const [noteId, setNoteId] = useState(() => crypto.randomUUID());
  const [state, action, pending] = useFormAction(async (previous: FormState, form: FormData) => {
    const result = await addCustomerNote(previous, form);
    if (result.status === "success") setNoteId(crypto.randomUUID());
    return result;
  }, idleForm);
  return (
    <>
      {notes.length > 0 && (
        <ul className="divide-y border-b">
          {notes.slice(0, SHOWN).map((note) => (
            <li key={note.id} className="px-5 py-3">
              <p className="break-words whitespace-pre-line">{note.body}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {note.author}, {formatDateTime(note.created_at)}
              </p>
            </li>
          ))}
          {notes.length > SHOWN && (
            <li className="px-5 py-2.5 text-xs text-muted-foreground">
              {notes.length - SHOWN} earlier {notes.length - SHOWN === 1 ? "note is" : "notes are"} in the history
            </li>
          )}
        </ul>
      )}
      <form action={action} className="space-y-3 px-5 py-4" noValidate>
        <input type="hidden" name="customerId" value={customerId} />
        <input type="hidden" name="noteId" value={noteId} suppressHydrationWarning />
        <TextareaField
          key={noteId}
          id="customer-note"
          name="body"
          label="New note"
          hint="Only office staff see notes. A saved note cannot be edited."
          maxLength={2000}
          defaultValue={state.status === "error" ? state.values?.body : undefined}
          errors={state.fieldErrors?.body}
        />
        <FormMessage state={state} />
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? "Saving…" : "Add note"}
        </Button>
      </form>
    </>
  );
}
