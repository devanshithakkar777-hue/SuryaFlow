"use client";

import { useState } from "react";
import { FormMessage } from "@/components/form-message";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import type { FormState } from "@/lib/form-state";
import { idleForm } from "@/lib/form-state";
import { formatDateTime } from "@/lib/format";
import { useFormAction } from "@/lib/use-form-action";
import { addNote } from "../actions";

type Note = { id: string; body: string; created_at: string; profiles: { full_name: string } };

/** Notes for the office. They are never part of a message to the customer. */
export function NoteSection({ applicationId, notes }: { applicationId: string; notes: Note[] }) {
  // One id for each note, so sending the form twice saves it once.
  const [noteId, setNoteId] = useState(() => crypto.randomUUID());
  const [state, action, pending] = useFormAction(async (previous: FormState, form: FormData) => {
    const result = await addNote(previous, form);
    if (result.status === "success") setNoteId(crypto.randomUUID());
    return result;
  }, idleForm);
  return (
    <>
      <form action={action} className="space-y-3 border-b px-5 py-4" noValidate>
        <input type="hidden" name="applicationId" value={applicationId} />
        <input type="hidden" name="noteId" value={noteId} suppressHydrationWarning />
        <TextareaField
          key={noteId}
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
      {notes.length === 0 ? (
        <p className="px-5 py-4 text-muted-foreground">No notes yet.</p>
      ) : (
        <ul className="divide-y">
          {notes.map((note) => (
            <li key={note.id} className="px-5 py-3">
              <p className="break-words whitespace-pre-line">{note.body}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {note.profiles.full_name}, {formatDateTime(note.created_at)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
