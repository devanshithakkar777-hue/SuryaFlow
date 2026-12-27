"use client";

import { ArrowRight, FolderOpen, LoaderCircle, MessageCircleQuestion, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { FormMessage } from "@/components/form-message";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CopilotAnswer } from "../answer";
import type { Intent } from "../intents";
import { MAX_QUESTION_LENGTH, type CopilotRequest } from "../schemas";
import { AnswerView } from "./answer-view";

type Props = {
  /** The case the page was opened from. */
  about: { id: string; label: string } | null;
  suggestions: { intent: Intent; question: string; needsCase: boolean }[];
};

type State = { status: "empty" | "loading" } | { status: "failed"; message: string } | { status: "done"; answer: CopilotAnswer };

const OFFLINE = "The answer could not be loaded. Check your connection and try again.";

export function CopilotPanel({ about, suggestions }: Props) {
  const [question, setQuestion] = useState("");
  const [state, setState] = useState<State>({ status: "empty" });
  const input = useRef<HTMLInputElement>(null);
  const loading = state.status === "loading";

  async function ask(request: CopilotRequest) {
    setQuestion(request.question);
    setState({ status: "loading" });
    try {
      const response = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...request, applicationId: about?.id }),
      });
      const body = await response.json();
      setState(response.ok ? { status: "done", answer: body } : { status: "failed", message: body.error ?? OFFLINE });
    } catch {
      setState({ status: "failed", message: OFFLINE });
    }
  }

  function choose({ intent, question: text, needsCase }: Props["suggestions"][number]) {
    if (about || !needsCase) return void ask({ question: text, intent });
    // Without an open case the person has to say which one, so leave the question ready to finish.
    setQuestion(intent === "customer_summary" ? "Summarise customer " : `${text.replace(/[?.]$/, "").replace(/ for this case$/, "")} for `);
    input.current?.focus();
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0 space-y-6">
        <form
          className="surface space-y-3 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (question.trim().length >= 2) void ask({ question });
          }}
        >
          <Label htmlFor="copilot-question">Your question</Label>
          <div className="flex flex-wrap gap-2 sm:flex-nowrap">
            <Input
              ref={input}
              id="copilot-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              maxLength={MAX_QUESTION_LENGTH}
              placeholder="Which documents are missing for SF-0012?"
              autoComplete="off"
              className="h-11 md:h-9"
            />
            <Button type="submit" disabled={loading || question.trim().length < 2} className="h-11 md:h-9">
              Ask
            </Button>
          </div>
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <FolderOpen className="mt-px size-3.5 shrink-0" aria-hidden />
            {about ? (
              <span className="flex flex-wrap items-center gap-x-2">
                <span>
                  About <span className="font-medium text-foreground">{about.label}</span>, unless you name another case.
                </span>
                <Link href="/copilot" className="focus-ring inline-flex min-h-11 items-center gap-1 rounded-sm underline-offset-4 hover:underline md:min-h-0">
                  <X className="size-3" aria-hidden />
                  Use all cases
                </Link>
              </span>
            ) : (
              "About all cases. Add a customer name or an SF number to ask about one."
            )}
          </p>
        </form>
        <div aria-live="polite" aria-busy={loading}>
          {state.status === "empty" && (
            <div className="surface">
              <EmptyState title="No question asked yet" icon={MessageCircleQuestion}>
                Type a question or choose one from the list.
              </EmptyState>
            </div>
          )}
          {loading && (
            <p className="surface flex items-center gap-3 p-5 text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
              Reading your records. This can take a few seconds.
            </p>
          )}
          {state.status === "failed" && (
            <div className="surface space-y-3 p-5">
              <FormMessage state={{ status: "error", message: state.message }} />
              <Button variant="outline" onClick={() => void ask({ question })}>
                Try again
              </Button>
            </div>
          )}
          {state.status === "done" && (
            <AnswerView answer={state.answer} onChoose={(choice) => void ask({ ...choice, question })} />
          )}
        </div>
      </div>
      <nav aria-labelledby="copilot-suggestions" className="surface overflow-clip">
        <h2 id="copilot-suggestions" className="border-b px-5 py-3.5">
          Questions you can ask
        </h2>
        <ul className="p-2">
          {suggestions.map((suggestion) => (
            <li key={suggestion.intent}>
              <button
                type="button"
                disabled={loading}
                onClick={() => choose(suggestion)}
                className="focus-ring group flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors hover:bg-muted disabled:opacity-50"
              >
                {suggestion.question}
                <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
