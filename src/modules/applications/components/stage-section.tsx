import { Check } from "lucide-react";
import Link from "next/link";
import { Disclosure } from "@/components/disclosure";
import { PhoneFold } from "@/components/phone-fold";
import { Section } from "@/components/section";
import { formatDate } from "@/lib/format";
import { PHONE_EXTRA } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { ACTOR_LABELS, SOURCE_LABELS } from "../labels";
import { reachableStages } from "../progress";
import type { ApplicationDetail } from "../queries";
import { StageForm } from "./stage-form";

type Props = { application: ApplicationDetail; canRecordOfficial: boolean; today: string };

const KIND_LABELS = { advance: "Reached", move_back: "Moved back to", import: "Caught up to" } as const;

export function StageSection({ application, canRecordOfficial, today }: Props) {
  const stages = application.scheme_versions.scheme_stages;
  const current = stages.find((stage) => stage.id === application.current_stage_id)!;
  const at = stages.indexOf(current);
  const labelById = new Map(stages.map((stage) => [stage.id, stage.label]));
  // Events are newest first, so the first match is the latest time a stage was reached.
  const reached = (stageId: string) => application.events.find((event) => event.to_stage_id === stageId);

  const allowed = (stage: (typeof stages)[number]) => canRecordOfficial || !stage.is_official;
  const option = (stage: (typeof stages)[number]) => ({ value: stage.id, label: stage.label });
  const reachable = reachableStages(stages, current);
  const next = reachable.filter(allowed);
  const earlier = stages.filter((stage) => stage.position < current.position && allowed(stage)).reverse();
  const later = stages.filter((stage) => stage.position > current.position && allowed(stage));
  const canCatchUp =
    application.events.every((event) => event.kind === "import" || event.to_stage_id === stages[0].id) &&
    !application.events.some((event) => event.kind === "move_back");
  const evidence = application.documents
    .filter((document) => document.status !== "rejected")
    .map((document) => ({
      value: document.id,
      label: `${document.document_types.label}, ${document.original_name}, ${formatDate(document.uploaded_at)}`,
    }));
  const form = { applicationId: application.id, currentStageId: current.id, evidence, today };

  return (
    <Section id="stages" title="Progress" note="Recorded by staff. SuryaFlow does not read the National Portal.">
      <PhoneFold label={`Show all ${stages.length} stages`}>
        <ol className="px-5 py-5">
          {stages.map((stage, index) => {
            // A phone starts with where the application stands and what comes next.
            const near = index >= at - 1 && index <= at + 2;
            const event = stage.position <= current.position ? reached(stage.id) : undefined;
            const isCurrent = stage.id === current.id;
            const passed = stage.position < current.position;
            return (
              <li
                key={stage.id}
                aria-current={isCurrent ? "step" : undefined}
                className={cn(
                  "relative flex gap-3 pb-4 before:absolute before:top-5 before:-bottom-0 before:left-[0.6875rem] before:w-px last:pb-0 last:before:hidden",
                  passed ? "before:bg-chart-1" : "before:bg-border-strong",
                  !near && PHONE_EXTRA,
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "z-[1] flex size-[1.4375rem] shrink-0 items-center justify-center rounded-full border",
                    isCurrent
                      ? "border-solar bg-solar-surface ring-4 ring-solar-surface"
                      : event
                        ? "border-chart-1 bg-chart-1 text-primary-foreground"
                        : "border-border-strong bg-card",
                  )}
                >
                  {isCurrent ? (
                    <span className="size-2 rounded-full bg-solar" />
                  ) : (
                    event && <Check className="size-3.5" />
                  )}
                </span>
                <div className="min-w-0 flex-1 pt-px sm:flex sm:justify-between sm:gap-4">
                  <p className={cn(isCurrent ? "font-semibold" : !event && "text-muted-foreground")}>
                    {stage.label}
                    {isCurrent && <span className="font-normal text-muted-foreground"> (current)</span>}
                  </p>
                  <p className="shrink-0 text-xs leading-5 text-muted-foreground">
                    {event
                      ? `${formatDate(event.occurred_on)}${stage.is_official && !event.evidence_document_id ? ", no evidence attached" : ""}`
                      : passed
                        ? stage.is_skippable
                          ? "Skipped"
                          : "Not recorded"
                        : `${ACTOR_LABELS[stage.actor]}${stage.is_skippable ? ", optional" : ""}`}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </PhoneFold>
      <div className="divide-y border-t">
        {application.status === "open" && next.length > 0 && (
          <Disclosure key={`record-${current.id}`} label="Record the next stage">
            <StageForm kind="advance" stages={next.map(option)} {...form} />
          </Disclosure>
        )}
        {application.status === "open" && next.length === 0 && reachable.length > 0 && (
          <p className="px-5 py-3 text-muted-foreground">
            The next stage is official. An owner or application coordinator records it.
          </p>
        )}
        {application.status === "open" && canCatchUp && later.length > 0 && (
          <Disclosure key={`catch-${current.id}`} label="Catch up an application that was already under way">
            <p className="mb-4 max-w-2xl text-muted-foreground">
              For work done before this application was added to SuryaFlow. Record each past stage with its real date, oldest
              first, so that deadlines are counted correctly.
            </p>
            <StageForm kind="import" stages={later.map(option)} {...form} />
          </Disclosure>
        )}
        {application.status === "open" && earlier.length > 0 && (canRecordOfficial || !current.is_official) && (
          <Disclosure key={`move-${current.id}`} label="Move back to an earlier stage">
            <StageForm kind="move_back" stages={earlier.map(option)} {...form} />
          </Disclosure>
        )}
        <Disclosure label={`All stage entries (${application.events.length})`}>
          <ol className="space-y-4">
            {application.events.map((event) => (
              <li key={event.id}>
                <p>
                  {KIND_LABELS[event.kind]} <span className="font-medium">{labelById.get(event.to_stage_id)}</span> on{" "}
                  {formatDate(event.occurred_on)}
                </p>
                {event.note && <p>{event.note}</p>}
                <p className="text-xs text-muted-foreground">
                  {SOURCE_LABELS[event.source]}
                  {event.documents ? (
                    <>
                      , evidence{" "}
                      <Link
                        href={`/applications/${application.id}/documents?document=${event.evidence_document_id}`}
                        className="link"
                      >
                        {event.documents.original_name}
                      </Link>
                    </>
                  ) : (
                    ", no evidence attached"
                  )}
                  . Recorded by {event.profiles.full_name}, {formatDate(event.recorded_at)}.
                </p>
              </li>
            ))}
          </ol>
        </Disclosure>
      </div>
    </Section>
  );
}
