import { CircleAlert, FileSearch, FolderOpen, ListTodo, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { StatCard } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { formatDate, todayInIndia } from "@/lib/format";
import { ActivityList } from "@/modules/activity/components/activity-list";
import { listActivity } from "@/modules/activity/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { AttentionList } from "@/modules/overview/components/attention-list";
import { Pipeline } from "@/modules/overview/components/pipeline";
import { getOverviewCounts, getPipeline, listApplicationsNeedingAction } from "@/modules/overview/queries";

export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage() {
  await requireMember(OFFICE_ROLES);
  const [counts, queue, activity, pipeline] = await Promise.all([
    getOverviewCounts(),
    listApplicationsNeedingAction(),
    listActivity({ limit: 8 }),
    getPipeline(),
  ]);
  return (
    <>
      <PageHeader
        title="Overview"
        description={formatDate(todayInIndia())}
        actions={
          <Button asChild>
            <Link href="/applications/new">
              <Plus aria-hidden />
              New application
            </Link>
          </Button>
        }
      />
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
          <StatCard
            icon={FolderOpen}
            label="Active applications"
            value={counts.activeApplications}
            note="Open or on hold"
            href="/applications"
          />
          <StatCard
            icon={CircleAlert}
            tone="solar"
            label="Need attention"
            value={counts.needAttention}
            note="Open, with a reason below"
            href="/applications?attention=1"
          />
          <StatCard
            icon={FileSearch}
            label="Documents to review"
            value={counts.pendingReviews}
            note="Uploaded, not yet verified"
            href="/documents"
          />
          <StatCard
            icon={ListTodo}
            tone={counts.overdueTasks > 0 ? "danger" : "neutral"}
            label="Overdue tasks"
            value={counts.overdueTasks}
            note="Past their due date"
            href="/tasks?show=overdue"
          />
        </div>
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <Section
            id="needs-action"
            title="Pending actions"
            note={
              counts.needAttention > queue.length
                ? `The ${queue.length} most urgent of ${counts.needAttention}`
                : "Most urgent first"
            }
          >
            <AttentionList items={queue} />
            {counts.needAttention > queue.length && (
              <Link
                href="/applications?attention=1"
                className="flex min-h-11 items-center justify-center border-t font-medium text-primary transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                See all {counts.needAttention}
              </Link>
            )}
          </Section>
          <div className="grid min-w-0 gap-6 md:max-xl:grid-cols-2 md:max-xl:items-start">
            <Section id="pipeline" title="Application pipeline" note="Live applications by stage">
              <Pipeline stages={pipeline} />
            </Section>
            <Section id="activity" title="Recent activity">
              <ActivityList items={activity} showApplication />
            </Section>
          </div>
        </div>
      </div>
    </>
  );
}
