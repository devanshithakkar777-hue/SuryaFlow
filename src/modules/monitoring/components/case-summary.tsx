"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { summariseCase } from "../actions";
import type { Explanation } from "../ai-explanation";

/** Asks for the reasons in plain words. The rules' own version is used whenever AI is not. */
export function CaseSummary({ applicationId, customerName }: { applicationId: string; customerName: string }) {
  const [summary, setSummary] = useState<Pick<Explanation, "text" | "source"> | "failed" | null>(null);
  const [pending, startTransition] = useTransition();
  const load = () =>
    startTransition(async () => {
      try {
        setSummary((await summariseCase(applicationId)) ?? "failed");
      } catch {
        setSummary("failed");
      }
    });
  return (
    <div aria-live="polite" className="min-w-0">
      {summary === "failed" ? (
        <p className="text-muted-foreground">No summary is available. The reasons above are complete.</p>
      ) : summary ? (
        <div className={cn("max-w-3xl space-y-1 rounded-lg px-4 py-3", summary.source === "ai" ? "bg-ai-surface" : "bg-muted")}>
          <p>{summary.text}</p>
          <p className="text-xs text-muted-foreground">
            {summary.source === "ai"
              ? "Worded by AI from the reasons above. Check them before you act."
              : "Built from the rules, without AI."}
          </p>
        </div>
      ) : (
        <Button variant="outline" size="sm" onClick={load} disabled={pending}>
          {pending ? "Summarising…" : "Summarise"}
          <span className="sr-only"> the application of {customerName}</span>
        </Button>
      )}
    </div>
  );
}
