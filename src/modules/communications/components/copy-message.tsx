"use client";

import { Copy } from "lucide-react";
import { useState, useTransition } from "react";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { idleForm, type FormState } from "@/lib/form-state";
import { recordCopied } from "../actions";

/** Copies the reviewed text, then records the copy. A copy that failed is never recorded. */
export function CopyMessage({ messageId, body }: { messageId: string; body: string }) {
  const [state, setState] = useState<FormState>(idleForm);
  const [pending, startTransition] = useTransition();

  function copy() {
    setState(idleForm);
    startTransition(async () => {
      try {
        await navigator.clipboard.writeText(body);
      } catch {
        setState({ status: "error", message: "Copying was blocked. Select the text and copy it yourself." });
        return;
      }
      const copied = "Copied. Paste it into WhatsApp, SMS or email and send it yourself.";
      const saved = await recordCopied(messageId).catch((): FormState => ({ status: "error" }));
      setState(
        saved.status === "success"
          ? { status: "success", message: copied }
          : { status: "error", message: "The text is copied, but the copy was not added to the history." },
      );
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" onClick={copy} disabled={pending}>
        <Copy aria-hidden />
        Copy message
      </Button>
      <FormMessage state={state} />
    </div>
  );
}
