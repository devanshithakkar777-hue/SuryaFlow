import Link from "next/link";
import { EmptyState } from "@/components/states";
import { listHref } from "@/lib/search-params";
import { cn } from "@/lib/utils";
import type { PipelineStage } from "../queries";

/** Only for the layout: which stages stand together. The rules work with the stages themselves. */
const GROUPS = [
  { label: "Onboarding", codes: ["onboarded", "documents_ready"] },
  { label: "Application", codes: ["applied", "vendor_selected", "feasibility"] },
  { label: "Agreement", codes: ["agreement_uploaded", "agreement_approved"] },
  { label: "Installation", codes: ["installed", "installation_submitted"] },
  { label: "DISCOM", codes: ["meter_installed", "discom_approved"] },
  { label: "Subsidy", codes: ["cfa_requested", "cfa_received", "state_topup_claimed"] },
  { label: "Handover", codes: ["handed_over"] },
];

const sum = (stages: PipelineStage[], key: "onTrack" | "needAttention") =>
  stages.reduce((total, stage) => total + stage[key], 0);

/** Where the active applications are. Each stage opens that part of the list. */
export function Pipeline({ stages, ownerId }: { stages: PipelineStage[]; ownerId: string }) {
  const total = sum(stages, "onTrack") + sum(stages, "needAttention");
  if (total === 0) {
    return (
      <EmptyState title="No active applications">Each stage shows here once applications are under way.</EmptyState>
    );
  }
  const known = new Set(GROUPS.flatMap((group) => group.codes));
  const others = stages.filter((stage) => !known.has(stage.code));
  const groups = [
    ...GROUPS.map(({ label, codes }) => ({ label, stages: stages.filter((stage) => codes.includes(stage.code)) })),
    { label: "Other", stages: others },
  ].filter((group) => group.stages.length > 0);
  return (
    <ol className="grid gap-px bg-border sm:grid-cols-2 md:grid-cols-4 xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none">
      {groups.map((group) => {
        const needAttention = sum(group.stages, "needAttention");
        const onTrack = sum(group.stages, "onTrack");
        const count = onTrack + needAttention;
        return (
          <li key={group.label} className="flex min-w-0 flex-col bg-card px-5 py-3 sm:px-4 sm:py-4 last:sm:max-xl:col-span-2">
            <div className="flex items-baseline justify-between sm:block">
              <h3 className="text-xs font-medium text-muted-foreground">{group.label}</h3>
              <p
                className={cn(
                  "text-base leading-6 font-semibold tabular-nums sm:mt-1 sm:text-xl sm:leading-7",
                  count === 0 && "text-muted-foreground",
                )}
              >
                {count}
              </p>
            </div>
            <div className="mt-1.5 flex h-1.5 sm:mt-2 gap-0.5 overflow-clip rounded-full bg-secondary" aria-hidden>
              {onTrack > 0 && <span className="bg-chart-1" style={{ flexGrow: onTrack }} />}
              {needAttention > 0 && <span className="bg-chart-2" style={{ flexGrow: needAttention }} />}
            </div>
            <ul className="-mx-1.5 mt-2.5 text-xs max-sm:mt-1">
              {group.stages.map(({ code, label, onTrack: good, needAttention: bad }) => {
                const here = good + bad;
                const row = "flex items-baseline justify-between gap-2 rounded-md px-1.5 py-1";
                if (here === 0) {
                  return (
                    <li key={code} className={cn(row, "text-muted-foreground max-sm:hidden")}>
                      <span className="min-w-0 break-words">{label}</span>
                      <span className="tabular-nums">0</span>
                    </li>
                  );
                }
                return (
                  <li key={code}>
                    <Link
                      href={listHref("/applications", { stage: code, owner: ownerId })}
                      className={cn(row, "transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-9 max-md:items-center")}
                    >
                      <span className="min-w-0 font-medium break-words">{label}</span>
                      <span className="shrink-0 font-semibold tabular-nums">
                        {here}
                        <span className="sr-only">
                          : {good} on track, {bad} {bad === 1 ? "needs" : "need"} attention
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

export function PipelineLegend() {
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-1">
      <span className="flex items-center gap-1.5">
        <span className="size-2 rounded-full bg-chart-1" aria-hidden /> On track
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2 rounded-full bg-chart-2" aria-hidden /> Needs attention
      </span>
    </span>
  );
}
