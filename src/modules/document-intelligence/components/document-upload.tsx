"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ACCEPTED_FILES, MAX_FILE_BYTES } from "../file-check";
import { postForResult } from "./post";

type Props = {
  applicationId: string;
  /** With one type, the choice is not shown. */
  documentTypes: { code: string; label: string }[];
  /** Links the file to a field task. Required for technicians. */
  taskId?: string;
};

/** Uploads one document, then has it read when it is a type the AI handles. */
export function DocumentUpload({ applicationId, documentTypes, taskId }: Props) {
  const router = useRouter();
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState<"idle" | "uploading" | "reading">("idle");
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);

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
    form.current?.reset();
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
              className="h-9 rounded-md border border-input bg-card px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring"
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
          <Input id={`${id}-file`} name="file" type="file" accept={ACCEPTED_FILES} aria-describedby={`${id}-hint`} />
        </div>
        <Button type="submit" disabled={step !== "idle"}>
          {step === "uploading" ? "Uploading…" : step === "reading" ? "Reading…" : "Upload"}
        </Button>
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        PDF, JPEG, PNG or WebP, up to 8 MB.
      </p>
      <p aria-live="polite" className={message?.failed ? "text-destructive" : "text-success"}>
        {message?.text}
      </p>
    </form>
  );
}
