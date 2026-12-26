import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { TrialRunner } from "@/modules/benchmark/components/trial-runner";
import { loadDataset } from "@/modules/benchmark/dataset";
import { nextSequenceNo } from "@/modules/benchmark/queries";
import { slotFor } from "@/modules/benchmark/schedule";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Timed case" };

export default async function TrialPage() {
  const member = await requireMember(OFFICE_ROLES);
  const slot = slotFor(await nextSequenceNo(member.fullName));
  const dataset = await loadDataset();
  const item = dataset.cases.find((candidate) => candidate.code === slot.caseCode);
  if (!item) throw new Error(`Benchmark case ${slot.caseCode} is missing`);
  const { customerName, consumerNumber, utilityName, sitePincode } = item.record;
  return (
    <>
      <PageHeader back={{ href: "/evaluation", label: "AI Evaluation" }} title="Timed case" description="Synthetic documents. Nothing here belongs to a real person." />
      {/* Only what the participant may see is passed on. The answers stay on the server. */}
      <TrialRunner
        slot={slot}
        record={{ customerName, consumerNumber, utilityName, sitePincode }}
        documents={item.documents.map((document) => document.type)}
        referenceDate={dataset.referenceDate}
      />
    </>
  );
}
