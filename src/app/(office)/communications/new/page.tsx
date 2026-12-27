import { TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { Avatar } from "@/components/avatar";
import { LinkTabs } from "@/components/link-tabs";
import { PageHeader } from "@/components/page-header";
import { SearchForm } from "@/components/search-form";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { formatReference } from "@/lib/format";
import { param, type SearchParams } from "@/lib/search-params";
import { cn } from "@/lib/utils";
import { keysOf } from "@/modules/applications/labels";
import { listApplications } from "@/modules/applications/queries";
import { CasePanel } from "@/modules/communications/components/case-panel";
import { MessageComposer } from "@/modules/communications/components/message-composer";
import { CATEGORY_LABELS, LANGUAGE_LABELS, UNREVIEWED_LANGUAGES } from "@/modules/communications/labels";
import { composerHref, getMessageContext, type MessageContext } from "@/modules/communications/queries";
import {
  draftWarnings,
  renderDraft,
  suggestedCategory,
  whyUnavailable,
} from "@/modules/communications/templates";
import { getCustomer, listCustomers } from "@/modules/customers/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Write a message" };

export default async function NewMessagePage({ searchParams }: { searchParams: SearchParams }) {
  await requireMember(OFFICE_ROLES);
  const params = await searchParams;
  const applicationId = z.uuid().safeParse(param(params, "application")).data;
  const customerId = z.uuid().safeParse(param(params, "customer")).data;
  const context = applicationId
    ? await getMessageContext({ applicationId })
    : customerId
      ? await getMessageContext({ customerId })
      : null;
  if (!context) return <ChooseCase search={param(params, "q")} notFound={Boolean(applicationId ?? customerId)} />;

  const category =
    z.enum(keysOf(CATEGORY_LABELS)).safeParse(param(params, "type")).data ?? suggestedCategory(context.facts);
  const language = z.enum(keysOf(LANGUAGE_LABELS)).catch("en").parse(param(params, "language"));
  const target = context.application ? { applicationId: context.application.id } : { customerId: context.customer.id };
  const draft = renderDraft(category, language, context.facts);
  const warnings = draft === null ? [] : draftWarnings(category, context.facts);

  return (
    <>
      <PageHeader
        back={{ href: "/communications", label: "Messages" }}
        title="Write a message"
        description={`To ${context.customer.fullName}${context.facts.application ? `, about ${context.facts.application.reference}` : ""}`}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[17rem_minmax(0,1fr)_21rem]">
        <Section id="templates" title="What it is about">
          <nav aria-label="Message templates" className="p-2">
            {keysOf(CATEGORY_LABELS).map((option) => {
              const reason = whyUnavailable(option, context.facts);
              const row = "block rounded-lg px-3 py-2.5";
              return reason ? (
                <div key={option} className={cn(row, "text-muted-foreground")}>
                  {CATEGORY_LABELS[option]}
                  <span className="block text-xs">{reason}</span>
                </div>
              ) : (
                <Link
                  key={option}
                  href={composerHref({ ...target, category: option, language })}
                  scroll={false}
                  aria-current={option === category ? "page" : undefined}
                  className={cn(
                    row,
                    "focus-ring transition-colors hover:bg-muted",
                    option === category && "bg-accent font-medium text-accent-foreground hover:bg-accent",
                  )}
                >
                  {CATEGORY_LABELS[option]}
                </Link>
              );
            })}
          </nav>
        </Section>
        <div className="min-w-0 space-y-6">
          <OtherApplications context={context} />
          <Section
            id="draft"
            title="Draft, not reviewed"
            action={
              <LinkTabs
                label="Language"
                tabs={keysOf(LANGUAGE_LABELS).map((option) => ({
                  label: LANGUAGE_LABELS[option],
                  href: composerHref({ ...target, category, language: option }),
                  active: option === language,
                }))}
              />
            }
          >
            {draft === null ? (
              <EmptyState title="This message does not fit the case">{whyUnavailable(category, context.facts)}</EmptyState>
            ) : (
              <>
                {(warnings.length > 0 || UNREVIEWED_LANGUAGES.includes(language)) && (
                  <ul className="space-y-1.5 border-b bg-warning-surface px-5 py-3 text-warning">
                    {UNREVIEWED_LANGUAGES.includes(language) && (
                      <Warning>
                        Unreviewed template: no fluent {LANGUAGE_LABELS[language]} reader has checked it yet. Use it only
                        if you read {LANGUAGE_LABELS[language]}.
                      </Warning>
                    )}
                    {warnings.map((warning) => (
                      <Warning key={warning}>{warning}</Warning>
                    ))}
                  </ul>
                )}
                {/* A new draft replaces the text when the template or the recorded facts change. */}
                <MessageComposer
                  key={draft}
                  customerId={context.customer.id}
                  applicationId={context.application?.id ?? null}
                  category={category}
                  language={language}
                  draft={draft}
                  contactPhone={context.facts.contactPhone}
                />
              </>
            )}
          </Section>
        </div>
        <div className="min-w-0 space-y-6">
          <CasePanel context={context} />
        </div>
      </div>
    </>
  );
}

function Warning({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </li>
  );
}

/** A customer without a chosen application: offer the applications, because most messages need one. */
async function OtherApplications({ context }: { context: MessageContext }) {
  if (context.application) return null;
  const customer = await getCustomer(context.customer.id);
  if (!customer || customer.applications.length === 0) return null;
  return (
    <Section id="applications" title="Is this about an application?">
      <ul className="divide-y">
        {customer.applications.map((application) => (
          <li key={application.id}>
            <Link
              href={composerHref({ applicationId: application.id })}
              className="focus-ring flex min-h-11 items-center gap-3 px-5 py-2 transition-colors hover:bg-muted"
            >
              <span className="font-mono text-xs">{formatReference(application.reference_no)}</span>
              {application.scheme_stages.label}
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

async function ChooseCase({ search, notFound }: { search: string; notFound: boolean }) {
  const [{ applications }, { customers }] = await Promise.all([
    listApplications({ search, status: "all", stage: "", ownerId: "", needsAttention: false, page: 1 }),
    listCustomers({ search, page: 1 }),
  ]);
  const withoutApplication = customers.filter((customer) => customer.application_count === 0);
  const rows = [
    ...applications.map((application) => ({
      key: application.id,
      href: composerHref({ applicationId: application.id }),
      name: application.customer_name,
      detail: `${formatReference(application.reference_no)}, ${application.stage_label}`,
    })),
    ...withoutApplication.map((customer) => ({
      key: customer.id,
      href: composerHref({ customerId: customer.id }),
      name: customer.full_name,
      detail: "No application yet",
    })),
  ];
  return (
    <>
      <PageHeader
        back={{ href: "/communications", label: "Messages" }}
        title="Write a message"
        description={notFound ? "That case was not found. Choose another." : "Choose who it is for."}
      />
      <div className="surface max-w-3xl overflow-clip">
        <SearchForm
          label="Find a customer or application"
          placeholder="Name, mobile, consumer or SF number"
          value={search}
          clearHref={search ? "/communications/new" : undefined}
        />
        {rows.length === 0 ? (
          <EmptyState title="Nothing matches">Check the spelling, or search by mobile number.</EmptyState>
        ) : (
          <ul className="divide-y">
            {rows.map((row) => (
              <li key={row.key}>
                <Link
                  href={row.href}
                  className="flex min-h-14 items-center gap-x-3 px-5 py-2 transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                >
                  <Avatar name={row.name} />
                  <span className="min-w-0 flex-1 sm:flex sm:items-center sm:justify-between sm:gap-4">
                    <span className="block font-medium">{row.name}</span>
                    <span className="block text-xs text-muted-foreground">{row.detail}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
