import { Plus, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LinkTabs } from "@/components/link-tabs";
import { Metric, MetricStrip } from "@/components/metric-strip";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { SectionFailed } from "@/components/states";
import { Button } from "@/components/ui/button";
import { formatDate, todayInIndia } from "@/lib/format";
import { listHref, param, type SearchParams } from "@/lib/search-params";
import { createClient } from "@/lib/supabase/server";
import { ActivityList } from "@/modules/activity/components/activity-list";
import { listActivity } from "@/modules/activity/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { AttentionList } from "@/modules/overview/components/attention-list";
import { Pipeline } from "@/modules/overview/components/pipeline";
import { ReviewQueue, UpcomingTasks } from "@/modules/overview/components/short-lists";
import {
  getOverviewCounts,
  getPipeline,
  listApplicationsNeedingAction,
  listOldestReviews,
  listUpcomingTasks,
} from "@/modules/overview/queries";
import { summarise, viewFor } from "@/modules/overview/scope";

export const metadata: Metadata = { title: "Overview" };

/** One failed part must not take the rest of the page with it. Null means it could not be loaded. */
async function attempt<T>(work: Promise<T>): Promise<T | null> {
  try {
    return await work;
  } catch (error) {
    console.error("overview", error);
    return null;
  }
}

const MORE =
  "flex min-h-11 items-center justify-center border-t font-medium text-primary transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";

export default async function OverviewPage({ searchParams }: { searchParams: SearchParams }) {
  const member = await requireMember(OFFICE_ROLES);
  const view = viewFor(member.role, param(await searchParams, "view"));
  const mine = view === "mine";
  const scope = { memberId: mine ? member.id : null };
  const person = scope.memberId ?? "";
  const today = todayInIndia();
  const db = await createClient();
  const [counts, queue, upcoming, reviews, pipeline, activity] = await Promise.all([
    attempt(getOverviewCounts(db, scope)),
    attempt(listApplicationsNeedingAction(db, scope)),
    attempt(listUpcomingTasks(db, scope)),
    attempt(listOldestReviews(db, scope)),
    attempt(getPipeline(db, scope)),
    attempt(listActivity({ limit: 8 })),
  ]);
  const attentionHref = listHref("/applications", { attention: 1, owner: person });
  const reviewSection = (
    <Section id="reviews" title="Documents to review" note="Oldest first">
      {reviews ? <ReviewQueue documents={reviews} /> : <SectionFailed />}
      {counts && reviews && counts.pendingReviews > reviews.length && (
        <Link href="/documents" className={MORE}>
          {mine ? "Open the company's review list" : `See all ${counts.pendingReviews}`}
        </Link>
      )}
    </Section>
  );
  return (
    <>
      <PageHeader
        title="Overview"
        description={
          <p>
            {formatDate(today)}
            {counts && `. ${summarise(counts)}`}
          </p>
        }
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/customers/new">
                <UserPlus aria-hidden />
                Add customer
              </Link>
            </Button>
            <Button asChild>
              <Link href="/applications/new">
                <Plus aria-hidden />
                New application
              </Link>
            </Button>
          </>
        }
      />
      <div className="space-y-6">
        <div className="flex">
          <LinkTabs
            label="What to show"
            tabs={[
              { label: "My work", href: "/overview?view=mine", active: mine },
              { label: "Whole company", href: "/overview?view=company", active: !mine },
            ]}
          />
        </div>
        {counts ? (
          <MetricStrip>
            <Metric
              label="Active applications"
              value={counts.activeApplications}
              note={mine ? "Yours, open or on hold" : "Open or on hold"}
              href={listHref("/applications", { owner: person })}
            />
            <Metric
              tone={counts.needAttention > 0 ? "warning" : "neutral"}
              label="Need attention"
              value={counts.needAttention}
              note="Open, with a reason below"
              href={attentionHref}
            />
            <Metric
              label="Documents to review"
              value={counts.pendingReviews}
              note={mine ? "In your applications" : "Uploaded, not yet verified"}
              href={mine ? "#reviews" : "/documents"}
            />
            <Metric
              tone={counts.overdueTasks > 0 ? "danger" : "neutral"}
              label="Overdue tasks"
              value={counts.overdueTasks}
              note={mine ? "Assigned to you, past the due date" : "Past their due date"}
              href={listHref("/tasks", { show: "overdue", person })}
            />
          </MetricStrip>
        ) : (
          <div className="surface">
            <SectionFailed />
          </div>
        )}
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <Section
            id="needs-action"
            title="Action required"
            note={
              counts && queue && counts.needAttention > queue.length
                ? `The ${queue.length} most urgent of ${counts.needAttention}`
                : "Most urgent first"
            }
          >
            {queue ? <AttentionList items={queue} /> : <SectionFailed />}
            {counts && queue && counts.needAttention > queue.length && (
              <Link href={attentionHref} className={MORE}>
                See all {counts.needAttention}
              </Link>
            )}
          </Section>
          <div className="grid min-w-0 gap-6 md:max-xl:grid-cols-2 md:max-xl:items-start">
            {member.role === "office_admin" && reviewSection}
            <Section id="upcoming" title="Coming up" note="Tasks and visits in the next 7 days">
              {upcoming ? <UpcomingTasks tasks={upcoming.tasks} today={today} /> : <SectionFailed />}
              {upcoming && upcoming.total > upcoming.tasks.length && (
                <Link href={listHref("/tasks", { person })} className={MORE}>
                  {upcoming.total - upcoming.tasks.length} more, see all tasks
                </Link>
              )}
            </Section>
            {member.role !== "office_admin" && reviewSection}
            <Section id="pipeline" title="Applications by stage" note={mine ? "Yours, active" : "Active"}>
              {pipeline ? <Pipeline stages={pipeline} ownerId={person} /> : <SectionFailed />}
            </Section>
            <Section id="activity" title="Recent activity" note="Whole company">
              {activity ? <ActivityList items={activity} showApplication /> : <SectionFailed />}
            </Section>
          </div>
        </div>
      </div>
    </>
  );
}
