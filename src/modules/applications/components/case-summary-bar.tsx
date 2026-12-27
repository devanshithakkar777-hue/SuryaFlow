import { DetailList } from "@/components/detail-list";
import { StageTrack } from "@/components/stage-track";
import { formatDate } from "@/lib/format";
import type { ApplicationDetail } from "../queries";

/** Where the application stands and the four facts staff look for first. */
export function CaseSummaryBar({ application, ownerName }: { application: ApplicationDetail; ownerName: string }) {
  const stages = application.scheme_versions.scheme_stages;
  const index = stages.findIndex((stage) => stage.id === application.current_stage_id);
  const next = stages.slice(index + 1).find((stage) => !stage.is_skippable);
  return (
    <div className="surface mb-6 overflow-clip">
      <div className="px-5 py-4">
        <p className="eyebrow">Current stage</p>
        <p className="mt-0.5 text-lg leading-7 font-semibold break-words">{stages[index].label}</p>
        <StageTrack bare step={index + 1} total={stages.length} label={stages[index].label} className="mt-3" />
        <p className="mt-2 text-xs text-muted-foreground">
          <span aria-hidden>
            Stage {index + 1} of {stages.length}
            {next && ", "}
          </span>
          {next && <>next: {next.label}</>}
        </p>
      </div>
      <DetailList
        items={[
          ["System size", `${application.capacity_kwp} kWp`],
          ["DISCOM", application.utilities.name],
          ["Looked after by", ownerName],
          ["Last progress", formatDate(application.last_progress_at)],
        ]}
        columns
        className="border-t bg-muted/50"
      />
    </div>
  );
}
