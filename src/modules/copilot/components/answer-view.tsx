import { ArrowRight, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import type { CopilotAnswer } from "../answer";
import type { FactGroup, RecordKind } from "../facts";
import type { Intent } from "../intents";

const GROUPS: { group: FactGroup; title: string }[] = [
  { group: "missing", title: "Missing or uncertain" },
  { group: "next", title: "Recommended next step" },
  { group: "confirmed", title: "From your records" },
];
const RECORD_LABELS: Record<RecordKind, string> = {
  application: "Application",
  customer: "Customer",
  task: "Task",
  document: "Documents",
  stage: "Progress",
  person: "Their tasks",
};
const row = "focus-ring flex min-h-11 w-full items-center justify-between gap-3 px-5 py-2.5 text-left transition-colors hover:bg-muted";

type Props = {
  answer: CopilotAnswer;
  onChoose: (choice: { intent: Intent; subjectId?: string }) => void;
};

function SubjectLink({ subject }: { subject: { label: string; href: string } }) {
  return (
    <Link href={subject.href} className="focus-ring rounded-sm text-xs font-medium text-primary underline-offset-4 hover:underline">
      {subject.label}
    </Link>
  );
}

export function AnswerView({ answer, onChoose }: Props) {
  switch (answer.status) {
    case "answered":
      return (
        <Section
          id="answer"
          title={answer.question.replace(/\?$/, "")}
          action={answer.subject ? <SubjectLink subject={answer.subject} /> : <span className="text-xs text-muted-foreground">All cases</span>}
        >
          {answer.summary && (
            <div className="space-y-1 border-b bg-ai-surface px-5 py-4">
              <p className="text-pretty">{answer.summary}</p>
              <p className="text-xs text-ai">Worded by AI from the records below. Check them before you act.</p>
            </div>
          )}
          {answer.note && <p className="border-b bg-muted px-5 py-2.5 text-xs text-muted-foreground">{answer.note} The records below are complete without it.</p>}
          {GROUPS.map(({ group, title }) => {
            const facts = answer.facts.filter((fact) => fact.group === group);
            if (facts.length === 0) return null;
            return (
              <div key={group} className="border-b px-5 py-4 last:border-b-0">
                <h3 className="mb-2 text-xs font-medium text-muted-foreground">{title}</h3>
                <ul className="space-y-2.5">
                  {facts.map((fact) => (
                    <li key={fact.id} className="flex items-start justify-between gap-4">
                      <span className="min-w-0 break-words">{fact.text}</span>
                      <Link
                        href={fact.source.href}
                        aria-label={`Open ${RECORD_LABELS[fact.source.kind].toLowerCase()}: ${fact.text}`}
                        className="focus-ring shrink-0 rounded-sm text-xs text-primary underline-offset-4 hover:underline"
                      >
                        {RECORD_LABELS[fact.source.kind]}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </Section>
      );
    case "draft":
      return (
        <Section id="answer" title="Draft customer update, not reviewed" action={<SubjectLink subject={answer.subject} />}>
          {answer.warnings.length > 0 && (
            <ul className="space-y-1.5 border-b bg-warning-surface px-5 py-3 text-warning">
              {answer.warnings.map((warning) => (
                <li key={warning} className="flex items-start gap-2">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {warning}
                </li>
              ))}
            </ul>
          )}
          <p className="px-5 py-4 whitespace-pre-line break-words">{answer.text}</p>
          <div className="flex flex-wrap items-center gap-3 border-t px-5 py-4">
            <Button asChild>
              <Link href={answer.href}>Review and edit</Link>
            </Button>
            <p className="text-xs text-muted-foreground">From a template and your records, without AI. SuryaFlow does not send messages.</p>
          </div>
        </Section>
      );
    case "choose":
      return (
        <Section id="answer" title={answer.message}>
          <ul className="divide-y">
            {answer.choices.map((choice) => (
              <li key={choice.subjectId}>
                <button type="button" className={row} onClick={() => onChoose({ intent: choice.intent, subjectId: choice.subjectId })}>
                  {choice.label}
                  <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </Section>
      );
    case "unsupported":
      return (
        <div className="surface space-y-2 p-5">
          <p className="font-medium">{answer.message}</p>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            {answer.suggestions.map((suggestion) => (
              <li key={suggestion.intent}>{suggestion.question}</li>
            ))}
          </ul>
        </div>
      );
    default:
      return <p className="surface p-5">{answer.message}</p>;
  }
}
