"use client";

import { useRouter } from "next/navigation";
import { ScanText } from "lucide-react";
import { useId, useRef, useState } from "react";
import { selectClass } from "@/components/select-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { recordTypeChoice } from "../actions";
import { ACCEPTED_FILES, MAX_FILE_BYTES } from "../file-check";
import { postForResult } from "./post";

type Props = {
  applicationId: string;
  /** With one type, the choice is not shown. */
  documentTypes: { code: string; label: string }[];
  /** Links the file to a field task. Required for technicians. */
  taskId?: string;
  /** Types whose current copy is verified and would be replaced. The database asks for a reason. */
  verifiedTypes?: readonly string[];
  /** Whether this member may replace a verified copy. */
  canReplaceVerified?: boolean;
  /** Offers an AI suggestion for the type. The person still chooses. */
  canSuggestType?: boolean;
};
type Suggestion = { type: string | null; runId: string | null };

/** Uploads one document, then has it read when it is a type the AI handles. */
export function DocumentUpload({
  applicationId,
  documentTypes,
  taskId,
  verifiedTypes = [],
  canReplaceVerified = false,
  canSuggestType = false,
}: Props) {
  const router = useRouter();
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [chosen, setChosen] = useState("");
  const type = documentTypes.some(({ code }) => code === chosen) ? chosen : documentTypes[0]?.code;
  const replacesVerified = verifiedTypes.includes(type);
  const refused = replacesVerified && !canReplaceVerified;
  const [step, setStep] = useState<"idle" | "suggesting" | "uploading" | "reading">("idle");
  const [hasFile, setHasFile] = useState(false);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  // Which file the running request is about. An answer for another file is dropped.
  const asked = useRef<File | null>(null);
  const suggested = documentTypes.find(({ code }) => code === suggestion?.type);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);

  function changeFile(event: React.ChangeEvent<HTMLInputElement>) {
    asked.current = null;
    setHasFile(Boolean(event.target.files?.length));
    setSuggestion(null);
    setMessage(null);
  }

  async function suggest() {
    const file = new FormData(form.current!).get("file");
    if (!(file instanceof File) || file.size === 0) return;
    if (file.size > MAX_FILE_BYTES) return setMessage({ text: "This file is larger than 8 MB.", failed: true });
    const body = new FormData();
    body.set("file", file);
    asked.current = file;
    setMessage(null);
    setSuggestion(null);
    setStep("suggesting");
    const answer = await postForResult<Suggestion>(`/api/applications/${applicationId}/documents/suggest-type`, body);
    setStep("idle");
    if (asked.current !== file) return;
    if (answer.ok) setSuggestion(answer.data);
    else setMessage({ text: answer.error, failed: true });
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const file = data.get("file");
    if (!(file instanceof File) || file.size === 0) return setMessage({ text: "Choose a file first.", failed: true });
    if (file.size > MAX_FILE_BYTES) return setMessage({ text: "This file is larger than 8 MB.", failed: true });
    if (taskId) data.set("taskId", taskId);

    setMessage(null);
    setStep("uploading");
    const upload = await postForResult<{ documentId: string; readable: boolean }>(
      `/api/applications/${applicationId}/documents`,
      data,
    );
    if (!upload.ok) {
      setStep("idle");
      return setMessage({ text: upload.error, failed: true });
    }
    if (suggestion?.runId && suggestion.type) void recordTypeChoice(suggestion.runId, suggestion.type === type);
    form.current?.reset();
    setHasFile(false);
    setSuggestion(null);
    // Technicians cannot start a reading, and their document types never need one.
    if (upload.data.readable && !taskId) {
      setStep("reading");
      router.refresh();
      const reading = await postForResult(`/api/documents/${upload.data.documentId}/extract`);
      setMessage(
        reading.ok
          ? { text: "Uploaded and read. Review the values.", failed: false }
          : { text: `Uploaded, but not read. ${reading.error}`, failed: true },
      );
    } else {
      setMessage({ text: "Uploaded.", failed: false });
    }
    setStep("idle");
    router.refresh();
  }

  return (
    <form ref={form} onSubmit={submit} className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        {documentTypes.length === 1 ? (
          <input type="hidden" name="documentType" value={documentTypes[0].code} />
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-type`}>Document</Label>
            <select
              id={`${id}-type`}
              name="documentType"
              className={selectClass}
              value={type}
              onChange={(event) => setChosen(event.target.value)}
            >
              {documentTypes.map((type) => (
                <option key={type.code} value={type.code}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor={`${id}-file`}>{documentTypes.length === 1 ? documentTypes[0].label : "File"}</Label>
          <Input id={`${id}-file`} name="file" type="file" accept={ACCEPTED_FILES} aria-describedby={`${id}-hint`} onChange={changeFile} />
        </div>
        {canSuggestType && (
          <Button type="button" variant="outline" disabled={!hasFile || step !== "idle"} onClick={suggest}>
            <ScanText aria-hidden />
            {step === "suggesting" ? "Looking…" : "Suggest the type"}
          </Button>
        )}
        <Button type="submit" disabled={step !== "idle" || refused}>
          {step === "uploading" ? "Uploading…" : step === "reading" ? "Reading…" : "Upload"}
        </Button>
      </div>
      {suggestion && (
        <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-ai-surface px-3 py-2">
          <Badge variant="ai">Suggested by AI</Badge>
          {suggested ? (
            <>
              <span>
                {suggested.label}
                {suggested.code === type && ", the same as your choice"}
              </span>
              {suggested.code !== type && (
                <Button type="button" size="sm" variant="outline" onClick={() => setChosen(suggested.code)}>
                  Use this type
                </Button>
              )}
            </>
          ) : (
            <span>Not sure what this is. Choose the type yourself.</span>
          )}
        </div>
      )}
      {replacesVerified &&
        (refused ? (
          <p className="text-warning">
            The current copy is verified. An owner or application coordinator can replace it.
          </p>
        ) : (
          <div className="max-w-xl space-y-1.5">
            <Label htmlFor={`${id}-reason`}>Why replace the verified copy?</Label>
            <Input id={`${id}-reason`} name="replaceReason" required minLength={3} maxLength={500} />
            <p className="text-xs text-muted-foreground">Kept in the history. The new copy must be verified again.</p>
          </div>
        ))}
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        PDF, JPEG, PNG or WebP, up to 8 MB.{canSuggestType && " A suggestion sends the file to the AI service."}
      </p>
      <p aria-live="polite" className={message?.failed ? "text-destructive" : "text-success"}>
        {message?.text}
      </p>
    </form>
  );
}
