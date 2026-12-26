import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { formatDate, todayInIndia } from "@/lib/format";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { ActivityList } from "@/modules/overview/components/activity-list";
import { AttentionList } from "@/modules/overview/components/attention-list";
import { SummaryStrip } from "@/modules/overview/components/summary-strip";
import { getOverviewCounts, listApplicationsNeedingAction, listRecentActivity } from "@/modules/overview/queries";

export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage() {
  await requireMember(OFFICE_ROLES);
  const [counts, queue, activity] = await Promise.all([
    getOverviewCounts(),
    listApplicationsNeedingAction(),
    listRecentActivity(),
  ]);
  return (
    <>
      <PageHeader title="Overview" description={formatDate(todayInIndia())} />
      <div className="space-y-5">
        <SummaryStrip
          figures={[
            { label: "Active applications", value: counts.activeApplications, note: "Open or on hold" },
            { label: "Need attention", value: counts.needAttention, note: "Open, with at least one reason below" },
            { label: "Documents to review", value: counts.pendingReviews, note: "Uploaded, not yet verified" },
            { label: "Overdue tasks", value: counts.overdueTasks, note: "Past their due date", urgent: true },
          ]}
        />
        <div className="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_22rem]">
          <Section
            id="needs-action"
            title="Applications requiring action"
            note={
              counts.needAttention > queue.length
                ? `The ${queue.length} most urgent of ${counts.needAttention}`
                : "Most urgent first"
            }
          >
            <AttentionList items={queue} />
          </Section>
          <Section id="activity" title="Recent activity">
            <ActivityList items={activity} />
          </Section>
        </div>
      </div>
    </>
  );
}
