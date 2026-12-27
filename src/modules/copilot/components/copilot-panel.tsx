"use client";

import { ArrowRight, Ban, FolderOpen, Link2, LoaderCircle, ScanText, X } from "lucide-react";
import { useRef, useState } from "react";
import { FormMessage } from "@/components/form-message";
import { SkeletonRows } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CopilotAnswer } from "../answer";
import { INTENT_GROUPS, type Intent } from "../intents";
import { MAX_QUESTION_LENGTH, type CopilotRequest } from "../schemas";
import { AnswerView } from "./answer-view";

type Props = {
  /** The case the page was opened from. */
  about: { id: string; label: string } | null;
  suggestions: { intent: Intent; question: string; needsCase: boolean }[];
};

type State = { status: "empty" | "loading" } | { status: "failed"; message: string } | { status: "done"; answer: CopilotAnswer };

const PROMISES = [
  { icon: Link2, title: "From your records", text: "Every line links to the application, task or document it comes from." },
  { icon: ScanText, title: "AI only words the summary", text: "It gets facts without names, and each sentence is checked against them." },
  { icon: Ban, title: "Nothing is changed or sent", text: "It cannot decide eligibility, give subsidy amounts or see the government portal." },
];

const OFFLINE = "The answer could not be loaded. Check your connection and try again.";

export function CopilotPanel({ about: openedFrom, suggestions }: Props) {
  const [about, setAbout] = useState(openedFrom);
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
        body: JSON.stringify({ applicationId: about?.id, ...request }),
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
    setQuestion(intent === "customer_summary" ? "Summarise customer " : `${text.replace(/[?.]$/, "").replace(/ for this application$/, "")} for `);
    input.current?.focus();
  }

  const subject = state.status === "done" && "subject" in state.answer ? state.answer.subject : null;
  const answered = state.status === "done" && state.answer.status === "answered" ? state.answer.intent : "customer_draft";
  const followUps = subject?.applicationId ? suggestions.filter((item) => item.needsCase && item.intent !== answered) : [];

  /** The next typed question is then about this case too, and the line under the question says so. */
  function followUp(next: { intent: Intent; question: string }) {
    if (!subject?.applicationId) return;
    setAbout({ id: subject.applicationId, label: subject.label });
    void ask({ question: next.question, intent: next.intent, applicationId: subject.applicationId });
  }

  function forgetCase() {
    setAbout(null);
    // So that reloading the page does not bring the case back.
    window.history.replaceState(null, "", "/copilot");
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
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
              className="h-11"
            />
            <Button type="submit" disabled={loading || question.trim().length < 2} className="h-11 w-full px-6 sm:w-auto">
              Ask
            </Button>
          </div>
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <FolderOpen className="mt-px size-3.5 shrink-0" aria-hidden />
            {about ? (
              <span className="flex flex-wrap items-center gap-x-2">
                <span>
                  About <span className="font-medium text-foreground">{about.label}</span>, unless you name another application.
                </span>
                <button
                  type="button"
                  onClick={forgetCase}
                  className="focus-ring inline-flex min-h-11 items-center gap-1 rounded-sm underline-offset-4 hover:underline md:min-h-0"
                >
                  <X className="size-3" aria-hidden />
                  Use all applications
                </button>
              </span>
            ) : (
              "About all applications. Add a name or an SF number to ask about one customer, application or colleague."
            )}
          </p>
        </form>
        <div aria-live="polite" aria-busy={loading}>
          {state.status === "empty" && (
            <ul className="surface grid gap-px overflow-clip bg-border max-lg:hidden xl:grid-cols-3">
              {PROMISES.map(({ icon: Icon, title, text }) => (
                <li key={title} className="bg-card p-5">
                  <Icon className="mb-3 size-5 text-primary" aria-hidden />
                  <p className="font-medium">{title}</p>
                  <p className="mt-1 text-pretty text-muted-foreground">{text}</p>
                </li>
              ))}
            </ul>
          )}
          {loading && (
            <div className="surface overflow-clip">
              <p className="flex items-center gap-3 border-b px-5 py-3 text-muted-foreground">
                <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
                Reading your records. This can take a few seconds.
              </p>
              <SkeletonRows rows={3} />
            </div>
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
            <AnswerView answer={state.answer} onChoose={(choice) => void ask({ ...choice, question })} followUps={followUps} onFollowUp={followUp} />
          )}
        </div>
      </div>
      <nav aria-labelledby="copilot-suggestions" className="surface overflow-clip">
        <h2 id="copilot-suggestions" className="border-b px-5 py-3">
          Questions you can ask
        </h2>
        <div className="divide-y">
          {INTENT_GROUPS.map(({ title, intents }) => (
            <div key={title} className="px-2 pt-3 pb-2">
              <h3 className="eyebrow px-3 pb-1">{title}</h3>
              <ul>
                {suggestions
                  .filter((suggestion) => intents.includes(suggestion.intent))
                  .map((suggestion) => (
                    <li key={suggestion.intent}>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => choose(suggestion)}
                        className="focus-ring group flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-left transition-colors hover:bg-muted disabled:opacity-50 lg:min-h-9"
                      >
                        {suggestion.question}
                        <ArrowRight
                          className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                          aria-hidden
                        />
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </nav>
    </div>
  );
}
