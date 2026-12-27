import {
  ArrowRight,
  CircleHelp,
  ClipboardList,
  FileText,
  Flag,
  FolderOpen,
  TriangleAlert,
  UserRound,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { Section } from "@/components/section";
import { SourceTag } from "@/components/source-tag";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CopilotAnswer } from "../answer";
import type { Fact, FactGroup, RecordKind } from "../facts";
import type { Intent } from "../intents";

const TITLES: Record<FactGroup, string> = {
  missing: "Missing or uncertain",
  next: "Recommended next step",
  confirmed: "From your records",
};
/** For one case or person, what is missing is the answer. Across all cases it is a remark on the list. */
const ORDER_FOR_ONE: FactGroup[] = ["missing", "next", "confirmed"];
const ORDER_FOR_ALL: FactGroup[] = ["next", "confirmed", "missing"];

const RECORDS: Record<RecordKind, { label: string; icon: typeof FolderOpen }> = {
  application: { label: "Application", icon: FolderOpen },
  customer: { label: "Customer", icon: UserRound },
  task: { label: "Task", icon: ClipboardList },
  document: { label: "Documents", icon: FileText },
  stage: { label: "Stages", icon: Flag },
  person: { label: "Their tasks", icon: UsersRound },
};
/** The page of one record. Any other link opens the list that a count was taken from. */
const ONE_RECORD = /^\/(?:applications|customers|tasks)\/[^/?]/;
const row = "focus-ring flex min-h-11 w-full items-center justify-between gap-3 px-5 py-2.5 text-left transition-colors hover:bg-muted";

type Props = {
  answer: CopilotAnswer;
  onChoose: (choice: { intent: Intent; subjectId?: string }) => void;
  /** More questions about the same case. */
  followUps: { intent: Intent; question: string }[];
  onFollowUp: (question: { intent: Intent; question: string }) => void;
};

function SubjectLink({ subject }: { subject: { label: string; href: string } }) {
  return (
    <Link href={subject.href} className="link focus-ring inline-flex min-h-11 items-center rounded-sm md:min-h-0">
      {subject.label}
    </Link>
  );
}

function FactRow({ fact }: { fact: Fact }) {
  const { kind, href } = fact.source;
  const { icon: Icon } = RECORDS[kind];
  const label = kind === "person" || ONE_RECORD.test(href) ? RECORDS[kind].label : "See list";
  return (
    <li className="group relative flex items-start gap-3 px-5 py-2.5 transition-colors hover:bg-muted">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0 flex-1 gap-4 sm:flex sm:justify-between">
        <p className="min-w-0 break-words">{fact.text}</p>
        <Link
          href={href}
          aria-label={`Open ${label.toLowerCase()}: ${fact.text}`}
          className="inline-flex shrink-0 items-center gap-1 self-start font-medium text-primary outline-none after:absolute after:inset-0 group-hover:underline focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
        >
          {label}
          <ArrowRight className="size-3.5 shrink-0" aria-hidden />
        </Link>
      </div>
    </li>
  );
}

function FollowUps({ followUps, onFollowUp }: Pick<Props, "followUps" | "onFollowUp">) {
  if (followUps.length === 0) return null;
  return (
    <div className="border-t px-5 py-4">
      <h3 className="eyebrow mb-2">Ask more about this application</h3>
      <ul className="flex flex-wrap gap-2">
        {followUps.map((item) => (
          <li key={item.intent}>
            <Button variant="outline" size="sm" className="h-11 md:h-8" onClick={() => onFollowUp(item)}>
              {item.question}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AnswerView({ answer, onChoose, followUps, onFollowUp }: Props) {
  switch (answer.status) {
    case "answered": {
      const order = answer.subject ? ORDER_FOR_ONE : ORDER_FOR_ALL;
      return (
        <Section
          id="answer"
          title={answer.question.replace(/\?$/, "")}
          action={answer.subject ? <SubjectLink subject={answer.subject} /> : <span className="text-muted-foreground">All applications</span>}
        >
          {answer.summary && (
            <div className="space-y-2 border-b bg-ai-surface px-5 py-4">
              <p className="text-base text-pretty">{answer.summary}</p>
              <SourceTag source="ai">Worded by AI from the records below. Check them before you act.</SourceTag>
            </div>
          )}
          {answer.note && (
            <p className="border-b bg-muted px-5 py-2.5 text-xs text-muted-foreground">
              {answer.note} The records below are complete without it.
            </p>
          )}
          <div className="divide-y">
            {order.map((group) => {
              const facts = answer.facts.filter((fact) => fact.group === group);
              if (facts.length === 0) return null;
              return (
                <div key={group} className="py-3">
                  <h3
                    className={cn(
                      "mb-1 flex items-center gap-1.5 px-5 text-xs font-semibold",
                      group === "missing" ? "text-warning" : group === "next" ? "text-primary" : "text-muted-foreground",
                    )}
                  >
                    {group === "missing" && <CircleHelp className="size-3.5" aria-hidden />}
                    {TITLES[group]}
                  </h3>
                  <ul>
                    {facts.map((fact) => (
                      <FactRow key={fact.id} fact={fact} />
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
          <FollowUps followUps={followUps} onFollowUp={onFollowUp} />
        </Section>
      );
    }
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
          <p className="max-w-prose px-5 py-5 break-words whitespace-pre-line">{answer.text}</p>
          <div className="flex flex-wrap items-center gap-3 border-t bg-muted/50 px-5 py-4">
            <Button asChild className="h-11 md:h-9">
              <Link href={answer.href}>Review and edit</Link>
            </Button>
            <p className="text-xs text-muted-foreground">From a template and your records, without AI. SuryaFlow does not send messages.</p>
          </div>
          <FollowUps followUps={followUps} onFollowUp={onFollowUp} />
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
    default:
      return (
        <p className="surface flex items-start gap-3 p-5 font-medium">
          <CircleHelp className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          {answer.message}
        </p>
      );
  }
}
