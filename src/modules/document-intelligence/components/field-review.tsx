"use client";

import { useState, useTransition } from "react";
import { SourceTag } from "@/components/source-tag";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { reviewFields, type ReviewResult } from "../actions";
import { attentionReasons, FIELD_LABELS } from "../checks";
import { reviewCues } from "../comparison";
import type { FieldKey } from "../extraction-contract";

export type ReviewField = {
  id: string;
  field_key: string;
  ai_value: string | null;
  confidence: "high" | "medium" | "low";
  evidence: string | null;
  page: number | null;
  review: "pending" | "accepted" | "corrected" | "rejected";
  final_value: string | null;
};

const REVIEW_LABELS = { accepted: "Accepted", corrected: "Corrected", rejected: "Not on document" } as const;

function FieldRow({ field, typed, editable }: { field: ReviewField; typed: boolean; editable: boolean }) {
  const [pending, start] = useTransition();
  const [failure, setFailure] = useState<ReviewResult>(null);
  const [value, setValue] = useState((field.review === "pending" ? field.ai_value : field.final_value) ?? "");
  const [changing, setChanging] = useState(false);
  const label = FIELD_LABELS[field.field_key as FieldKey] ?? field.field_key;
  const cue = typed ? null : reviewCues(attentionReasons(field));
  const open = editable && (field.review === "pending" || changing);
  const text = value.trim();
  const decision = !text ? "rejected" : text === field.ai_value ? "accepted" : "corrected";

  function save() {
    start(async () => {
      const result = await reviewFields([
        { fieldId: field.id, decision, ...(decision === "corrected" && { finalValue: text }) },
      ]);
      setFailure(result);
      if (!result) setChanging(false);
    });
  }

  return (
    <li className="space-y-1.5 px-5 py-3.5 transition-colors has-[input:focus]:bg-muted/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor={field.id}>{label}</Label>
        {field.review === "pending" ? (
          cue ? <Badge variant="warning">{cue.label}</Badge> : !typed && <SourceTag source="ai" />
        ) : (
          <Badge variant={field.review === "accepted" ? "success" : "neutral"}>{REVIEW_LABELS[field.review]}</Badge>
        )}
      </div>
      {field.review === "pending" && cue && <p className="text-xs text-warning">{cue.detail}</p>}
      {open ? (
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <Input
            id={field.id}
            value={value}
            autoComplete="off"
            // Tinted until a person decides or types something else.
            className={cn(!typed && field.review === "pending" && text && text === field.ai_value && "border-ai/40 bg-ai-surface/60")}
            placeholder={field.field_key === "bill_date" ? "YYYY-MM-DD" : undefined}
            onChange={(event) => setValue(event.target.value)}
          />
          <Button type="submit" variant="outline" disabled={pending} className="w-36">
            {pending
              ? "Saving…"
              : { accepted: "Accept", corrected: "Save correction", rejected: "Not on document" }[decision]}
          </Button>
        </form>
      ) : (
        <div className="flex items-baseline justify-between gap-2">
          <output id={field.id} className="font-medium">
            {field.final_value ?? (field.review === "pending" ? field.ai_value : null) ?? "None"}
          </output>
          {editable && (
            <Button variant="link" size="sm" onClick={() => setChanging(true)}>
              Change
            </Button>
          )}
        </div>
      )}
      {field.evidence && (
        <p className="border-l-2 border-ai/40 pl-2.5 text-xs text-muted-foreground">
          Read from: “{field.evidence}”{field.page && field.page > 1 ? `, page ${field.page}` : ""}
        </p>
      )}
      {field.review === "corrected" && field.ai_value && (
        <p className="text-xs text-muted-foreground">The AI read: {field.ai_value}</p>
      )}
      {failure && (
        <p role="alert" className="text-xs text-destructive">
          {failure.error}
        </p>
      )}
    </li>
  );
}

/** The values read from one document, each waiting for a person's decision. */
export function FieldReview({ fields, typed, editable }: { fields: ReviewField[]; typed: boolean; editable: boolean }) {
  const [pending, start] = useTransition();
  const [failure, setFailure] = useState<ReviewResult>(null);
  // Only values without any warning can be accepted together. The rest need a look each.
  const clear = typed ? [] : fields.filter((field) => field.review === "pending" && attentionReasons(field).length === 0);
  return (
    <>
      <ul className="divide-y">
        {fields.map((field) => (
          // The key changes after a decision, so the row starts again from the saved value.
          <FieldRow key={`${field.id}-${field.review}-${field.final_value}`} {...{ field, typed, editable }} />
        ))}
      </ul>
      {editable && clear.length > 1 && (
        <div className="flex flex-wrap items-center gap-3 border-t bg-muted px-5 py-3.5">
          <Button
            disabled={pending}
            onClick={() =>
              start(async () =>
                setFailure(await reviewFields(clear.map((field) => ({ fieldId: field.id, decision: "accepted" })))),
              )
            }
          >
            {pending ? "Saving…" : `Accept ${clear.length} values without warnings`}
          </Button>
          <p className="text-xs text-muted-foreground">Compare them with the document first.</p>
          {failure && (
            <p role="alert" className="text-destructive">
              {failure.error}
            </p>
          )}
        </div>
      )}
    </>
  );
}
