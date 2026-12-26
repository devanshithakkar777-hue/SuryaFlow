"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";

/** The drafted update. Staff can change it; nothing is sent from here. */
export function StatusMessage({ draft }: { draft: string }) {
  const [text, setText] = useState(draft);
  const [result, setResult] = useState<"copied" | "failed" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      setResult("failed");
    }
  }

  return (
    <div className="space-y-4 p-5">
      <TextareaField
        name="statusMessage"
        label="Message"
        hint="Written from the recorded facts. Read it before you send it. SuryaFlow does not send messages."
        rows={12}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setResult(null);
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" onClick={copy}>
          {result === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
          Copy message
        </Button>
        <p aria-live="polite" className="text-xs text-muted-foreground">
          {result === "copied" && "Copied. Paste it into WhatsApp or SMS."}
          {result === "failed" && "Copying was blocked. Select the text and copy it."}
        </p>
      </div>
    </div>
  );
}
