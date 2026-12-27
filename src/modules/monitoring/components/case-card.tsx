import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { TaskForm } from "@/modules/tasks/components/task-form";
import type { MonitoredCase } from "../queries";
import { formatDays, STATE_LABELS, type AttentionState, type Condition } from "../rules";
import { AcknowledgeForm, BringBackForm } from "./acknowledge-form";
import { CaseSummary } from "./case-summary";

const TONE: Record<AttentionState, "danger" | "warning" | "success"> = {
  blocked: "danger",
  needs_attention: "warning",
  on_track: "success",
};
export const StateBadge = ({ state }: { state: AttentionState }) => (
  <Badge variant={TONE[state]}>{STATE_LABELS[state]}</Badge>
);

export type OpenForm = { applicationId: string; key: string; form: "task" | "aside" } | null;

type Props = {
  item: MonitoredCase;
  people: { value: string; label: string }[];
  open: OpenForm;
  /** Address of this page with one form open, or with none. */
  hrefFor: (open: OpenForm) => string;
  dates: { today: string; earliest: string; latest: string };
};

export function CaseCard({ item, people, open, hrefFor, dates }: Props) {
  const { assessment } = item;
  return (
    <li id={item.id} className="scroll-mt-20 px-5 py-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link href={`/applications/${item.id}`} className="focus-ring rounded-sm font-medium hover:underline">
              {item.customerName}
            </Link>
            <StateBadge state={assessment.state} />
            {item.onHold && <Badge variant="neutral">On hold</Badge>}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            <span className="font-mono">{item.reference}</span>, {item.city}. Stage: {item.stage}
          </p>
        </div>
        <p className="text-muted-foreground tabular-nums">
          {item.daysWithoutProgress === 0 ? "Progress recorded today" : `${formatDays(item.daysWithoutProgress)} without progress`}
        </p>
      </div>
      <ul className="mt-4 divide-y rounded-lg border">
        {assessment.conditions.map((condition) => (
          <ConditionRow
            key={condition.key}
            condition={condition}
            item={item}
            people={people}
            open={open?.applicationId === item.id && open.key === condition.key ? open.form : null}
            hrefFor={hrefFor}
            dates={dates}
          />
        ))}
      </ul>
      {assessment.conditions.length > 1 && (
        <div className="mt-3">
          <CaseSummary applicationId={item.id} customerName={item.customerName} />
        </div>
      )}
    </li>
  );
}

function ConditionRow({
  condition,
  item,
  people,
  open,
  hrefFor,
  dates,
}: Omit<Props, "open"> & { condition: Condition; open: "task" | "aside" | null }) {
  const { action, acknowledged, responsible } = condition;
  const taskExists = action.taskTitle !== null && item.taskTitles.includes(action.taskTitle);
  const link = (form: "task" | "aside") =>
    hrefFor(open === form ? null : { applicationId: item.id, key: condition.key, form });
  return (
    <li className="px-4 py-3">
      <div className="grid gap-x-6 gap-y-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_12.5rem] lg:items-start">
        <div className="min-w-0 space-y-1">
          <Badge variant={condition.state === "blocked" || condition.code === "official_deadline" ? "danger" : "warning"}>
            {condition.label}
          </Badge>
          <p className="break-words">{condition.text}</p>
        </div>
        <div className="min-w-0 space-y-1">
          <Link
            href={action.href}
            className="focus-ring group inline-flex min-h-11 items-center gap-1.5 rounded-sm font-medium text-primary hover:underline md:min-h-0"
          >
            {action.label}
            <ArrowRight className="size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
          <p className="text-xs text-muted-foreground">
            {responsible ? `Responsible: ${responsible.name}` : "Nobody is responsible yet"}
            {condition.since && `. Since ${formatDate(condition.since)}`}
            {condition.basis === "official" && ". Limit from the scheme rules"}
          </p>
          {acknowledged && (
            <p className="text-xs text-muted-foreground">
              Set aside by {acknowledged.by} until {formatDate(acknowledged.until)}: {acknowledged.note}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          {taskExists ? (
            <span className="text-xs text-muted-foreground">Task already open</span>
          ) : (
            action.taskTitle && (
              <Button asChild variant="outline" size="sm">
                <Link href={link("task")} scroll={false} aria-expanded={open === "task"}>
                  {open === "task" ? "Close" : "Create task"}
                </Link>
              </Button>
            )
          )}
          {acknowledged && <BringBackForm applicationId={item.id} conditionKey={condition.key} today={dates.today} />}
          {!acknowledged && condition.basis !== "official" && (
            <Button asChild variant="ghost" size="sm">
              <Link href={link("aside")} scroll={false} aria-expanded={open === "aside"}>
                {open === "aside" ? "Close" : "Set aside"}
              </Link>
            </Button>
          )}
        </div>
      </div>
      {open === "task" && action.taskTitle && !taskExists && (
        <div className="mt-4 border-t pt-4">
          <TaskForm
            applicationId={item.id}
            people={people}
            task={{ id: "", title: action.taskTitle, instructions: null, assignee_id: responsible?.id ?? null, due_on: null }}
          />
        </div>
      )}
      {open === "aside" && !acknowledged && condition.basis !== "official" && (
        <div className="mt-4 border-t pt-4">
          <AcknowledgeForm applicationId={item.id} conditionKey={condition.key} earliest={dates.earliest} latest={dates.latest} />
        </div>
      )}
    </li>
  );
}
