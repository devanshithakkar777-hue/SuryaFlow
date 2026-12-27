import type { Metadata } from "next";
import Link from "next/link";
import { DetailList } from "@/components/detail-list";
import { Section } from "@/components/section";
import { formatDate } from "@/lib/format";
import { listTeam } from "@/modules/identity/queries";
import { OFFICE_ROLES, ROLE_LABELS, STAFF_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";
import { CompanyForm } from "@/modules/settings/components/company-form";
import { getCompany } from "@/modules/settings/queries";

export const metadata: Metadata = { title: "Company" };

export default async function CompanyPage() {
  const member = await requireMember(OFFICE_ROLES);
  const isOwner = member.role === "owner";
  const [company, team] = await Promise.all([getCompany(), listTeam()]);
  const active = team.filter((person) => person.is_active);
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <Section id="company" title="Company details" note={isOwner ? undefined : "Only an owner can change these"}>
        {isOwner ? (
          <CompanyForm company={company} />
        ) : (
          <DetailList
            items={[
              ["Company name", company.name],
              ["Office address", company.address ?? "Not recorded"],
              ["Office email", company.email ?? "Not recorded"],
            ]}
          />
        )}
      </Section>
      <div className="space-y-6">
        <Section id="contact" title="Customer contact">
          <DetailList items={[["Phone number", company.contact_phone ?? "Not recorded"]]} />
          {isOwner && (
            <p className="border-t px-5 py-3">
              <Link href="/settings/contact" className="text-primary underline">
                Change the customer contact
              </Link>
            </p>
          )}
        </Section>
        <Section id="people" title="People with access" note={`${active.length} in total`}>
          <DetailList
            items={STAFF_ROLES.map((role) => [ROLE_LABELS[role], active.filter((person) => person.role === role).length] as const)}
          />
        </Section>
        <p className="px-1 text-xs text-muted-foreground">
          In SuryaFlow since {formatDate(company.created_at)}.
          {company.is_demo && " This is a demonstration company with made-up records."}
        </p>
      </div>
    </div>
  );
}
