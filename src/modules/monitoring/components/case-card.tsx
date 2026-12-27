import Link from "next/link";
import { AttentionItem } from "@/components/attention-item";
import { PhoneFold } from "@/components/phone-fold";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { TaskForm } from "@/modules/tasks/components/task-form";
import type { MonitoredCase } from "../queries";
import { conditionTone, formatDays, STATE_LABELS, type AttentionState, type Condition } from "../rules";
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
  const more = assessment.conditions.length - 1;
  // An open form may belong to any reason, so then every reason is shown.
  const foldable = more > 0 && open?.applicationId !== item.id;
  const reasons = (
    // Rows are more than one element each, so a phone hides them by place. Most urgent comes first.
    <ul className={cn("divide-y", foldable && "max-md:group-data-folded/fold:[&>li:nth-child(n+2)]:hidden")}>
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
  );
  return (
    <li id={item.id} className="surface scroll-mt-20 overflow-clip">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 border-b px-5 py-4">
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link href={`/applications/${item.id}`} className="focus-ring rounded-sm font-medium hover:underline">
              {item.customerName}
            </Link>
            <StateBadge state={assessment.state} />
            {item.onHold && <Badge variant="neutral">On hold</Badge>}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            <span className="font-mono">{item.reference}</span>, {item.city}. Stage: {item.stage}
          </p>
        </div>
        <p className="text-muted-foreground tabular-nums">
          {item.daysWithoutProgress === 0 ? "Progress recorded today" : `${formatDays(item.daysWithoutProgress)} without progress`}
        </p>
      </div>
      {foldable ? <PhoneFold label={`Show ${more} more ${more === 1 ? "reason" : "reasons"}`}>{reasons}</PhoneFold> : reasons}
      {assessment.conditions.length > 1 && (
        <div className="border-t px-5 py-3">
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
    <>
      <AttentionItem
        tone={conditionTone(condition.code)}
        title={condition.label}
        next={{ label: action.label, href: action.href }}
        who={responsible?.name ?? null}
        actions={
          <>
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
          </>
        }
      >
        <p>{condition.text}</p>
        {(condition.since || condition.basis === "official") && (
          <p className="mt-0.5 text-xs">
            {[condition.since && `Since ${formatDate(condition.since)}`, condition.basis === "official" && "Limit from the scheme rules"]
              .filter(Boolean)
              .join(". ")}
          </p>
        )}
        {acknowledged && (
          <p className="mt-0.5 text-xs">
            Set aside by {acknowledged.by} until {formatDate(acknowledged.until)}: {acknowledged.note}
          </p>
        )}
      </AttentionItem>
      {open === "task" && action.taskTitle && !taskExists && (
        <li className="bg-muted/50 px-5 py-4">
          <TaskForm
            applicationId={item.id}
            people={people}
            suggested={{ title: action.taskTitle, assigneeId: responsible?.id ?? null }}
          />
        </li>
      )}
      {open === "aside" && !acknowledged && condition.basis !== "official" && (
        <li className="bg-muted/50 px-5 py-4">
          <AcknowledgeForm applicationId={item.id} conditionKey={condition.key} earliest={dates.earliest} latest={dates.latest} />
        </li>
      )}
    </>
  );
}
