import { History } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ActivityTimeline, TimelineItem } from "@/components/activity-timeline";
import { DetailList } from "@/components/detail-list";
import { Section } from "@/components/section";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatDateTime } from "@/lib/format";
import { getTeamMember, listMemberHistory } from "@/modules/identity/queries";
import { ROLE_LABELS } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { AccessButton } from "../access-button";
import { PasswordForm, RoleForm } from "./member-forms";

export const metadata: Metadata = { title: "Team member" };

export default async function TeamMemberPage({ params }: { params: Promise<{ memberId: string }> }) {
  const member = await requireMember(["owner"]);
  const { memberId } = await params;
  if (!z.uuid().safeParse(memberId).success) notFound();
  const [person, history] = await Promise.all([getTeamMember(memberId), listMemberHistory(memberId)]);
  if (!person) notFound();
  const isSelf = person.id === member.id;
  return (
    <div className="space-y-6">
      <p>
        <Link href="/settings/team" className="text-primary underline">
          All team members
        </Link>
      </p>
      <Section
        id="member"
        title={person.full_name}
        action={!isSelf && <AccessButton memberId={person.id} name={person.full_name} active={person.is_active} />}
      >
        <DetailList
          items={[
            ["Role", ROLE_LABELS[person.role]],
            [
              "Access",
              <Badge key="access" variant={person.is_active ? "success" : "neutral"}>
                {person.is_active ? "Active" : "Turned off"}
              </Badge>,
            ],
            ["Email", person.email],
            ["Added", formatDate(person.created_at)],
            ["Unfinished tasks", person.tasks],
            ["Active applications", person.applications],
          ]}
        />
      </Section>
      {isSelf ? (
        <p className="text-muted-foreground">
          Nobody changes their own role or access. Change your password under{" "}
          <Link href="/settings/account" className="text-primary underline">
            Your account
          </Link>
          .
        </p>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Section id="role-change" title="Change role">
            <RoleForm memberId={person.id} role={person.role} />
          </Section>
          <Section id="password-reset" title="Reset password">
            <PasswordForm memberId={person.id} />
          </Section>
        </div>
      )}
      <Section id="history" title="Changes to this member" note="Newest first">
        {history.length === 0 ? (
          <p className="px-5 py-4 text-muted-foreground">No change has been recorded.</p>
        ) : (
          <ActivityTimeline>
            {history.map((entry) => (
              <TimelineItem key={entry.id} icon={History} meta={`${formatDateTime(entry.at)}, by ${entry.actor}`}>
                {entry.text}
              </TimelineItem>
            ))}
          </ActivityTimeline>
        )}
      </Section>
    </div>
  );
}
