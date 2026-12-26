import type { Metadata } from "next";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import type { Database } from "@/lib/supabase/database.types";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { getSchemeReference } from "@/modules/scheme/queries";

export const metadata: Metadata = { title: "Scheme reference" };

type Enums = Database["public"]["Enums"];

const ACTOR_LABELS: Record<Enums["stage_actor"], string> = {
  installer: "Installer",
  customer: "Customer",
  discom: "DISCOM",
  government: "Government",
};

const INTAKE_LABELS: Record<Enums["intake_status"], string> = {
  paused: "New applications paused",
  reopening_announced: "Reopening announced, not confirmed",
  observed_open: "Seen open by staff",
  observed_closed: "Seen closed by staff",
  closed: "Closed",
};

export default async function SchemePage() {
  await requireMember(OFFICE_ROLES);
  const { version, intake } = await getSchemeReference("PMSG");
  if (!version) return <p>No published scheme version is loaded. Run the database migrations.</p>;

  const stageLabels = new Map(version.scheme_stages.map((stage) => [stage.code, stage.label]));
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2>{version.schemes.name}</h2>
        <p className="max-w-3xl text-muted-foreground">
          Version {version.version}, in effect from {formatDate(version.effective_from)}. {version.source_note} Stages are
          recorded by staff. SuryaFlow does not read the National Portal.
        </p>
      </div>

      <section aria-labelledby="intake" className="space-y-2">
        <h3 id="intake">New applications</h3>
        {intake.length === 0 ? (
          <p className="text-muted-foreground">No status has been recorded.</p>
        ) : (
          <ul className="divide-y rounded-md border bg-card">
            {intake.map((entry) => (
              <li key={entry.id} className="grid gap-x-4 gap-y-1 p-3 md:grid-cols-[8rem_1fr]">
                <span className="font-mono text-xs leading-5 text-muted-foreground">{formatDate(entry.effective_on)}</span>
                <div>
                  <p className="font-medium">{INTAKE_LABELS[entry.status]}</p>
                  {entry.note && <p>{entry.note}</p>}
                  <p className="text-xs text-muted-foreground">
                    {entry.source_url ? (
                      <a href={entry.source_url} rel="noreferrer" target="_blank" className="underline">
                        {entry.source_title}
                      </a>
                    ) : (
                      entry.source_title
                    )}
                    {entry.is_primary_source ? " (official source)" : " (not an official source)"}, recorded{" "}
                    {formatDate(entry.recorded_at)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="stages" className="space-y-2">
        <h3 id="stages">Stages</h3>
        <div className="rounded-md border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Stage</TableHead>
                <TableHead>Done by</TableHead>
                <TableHead>Official limit</TableHead>
                <TableHead>Our target</TableHead>
                <TableHead>Rules</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {version.scheme_stages.map((stage) => {
                const from = stage.due_from_stage ? stageLabels.get(stage.due_from_stage) : null;
                return (
                  <TableRow key={stage.code}>
                    <TableCell className="min-w-56 whitespace-normal">
                      <span className="font-medium">{stage.label}</span>
                      {stage.is_skippable && <span className="text-muted-foreground"> (can be skipped)</span>}
                      {stage.deadline_note && (
                        <span className="block text-xs text-muted-foreground">{stage.deadline_note}</span>
                      )}
                    </TableCell>
                    <TableCell>{ACTOR_LABELS[stage.actor]}</TableCell>
                    <TableCell className="whitespace-normal">
                      {stage.official_due_days ? `${stage.official_due_days} days from “${from}”` : "None"}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {stage.internal_due_days ? `${stage.internal_due_days} days from “${from}”` : "None"}
                    </TableCell>
                    <TableCell className="font-mono text-xs whitespace-normal">
                      {stage.rule_refs.join(", ") || "Internal step"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </section>

      <section aria-labelledby="documents" className="space-y-2">
        <h3 id="documents">Required documents</h3>
        <div className="rounded-md border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Document</TableHead>
                <TableHead>Needed before</TableHead>
                <TableHead>Basis</TableHead>
                <TableHead>Rules</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {version.scheme_document_requirements.map((requirement) => (
                <TableRow key={requirement.document_types.label}>
                  <TableCell className="min-w-56 whitespace-normal">
                    <span className="font-medium">{requirement.document_types.label}</span>
                    {requirement.note && <span className="block text-xs text-muted-foreground">{requirement.note}</span>}
                  </TableCell>
                  <TableCell className="whitespace-normal">{stageLabels.get(requirement.required_for_stage)}</TableCell>
                  <TableCell>{requirement.basis === "official" ? "Scheme requirement" : "Our own check"}</TableCell>
                  <TableCell className="font-mono text-xs">{requirement.rule_refs.join(", ") || "None"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
