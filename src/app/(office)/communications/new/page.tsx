import { TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { Disclosure } from "@/components/disclosure";
import { LinkTabs } from "@/components/link-tabs";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { EmptyState } from "@/components/states";
import { formatDate, formatReference } from "@/lib/format";
import { param, type SearchParams } from "@/lib/search-params";
import { cn } from "@/lib/utils";
import { keysOf } from "@/modules/applications/labels";
import { planWording } from "@/modules/communications/ai-wording";
import { CasePanel } from "@/modules/communications/components/case-panel";
import { CasePicker } from "@/modules/communications/components/case-picker";
import { MessageComposer } from "@/modules/communications/components/message-composer";
import { CATEGORY_LABELS, LANGUAGE_LABELS, languagesFor } from "@/modules/communications/labels";
import { composerHref, getMessageContext, type MessageContext } from "@/modules/communications/queries";
import {
  draftWarnings,
  renderDraft,
  suggestedCategory,
  whyUnavailable,
} from "@/modules/communications/templates";
import { getCustomer } from "@/modules/customers/queries";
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
  if (!context) {
    return (
      <CasePicker
        title="Write a message"
        back={{ href: "/communications", label: "Messages" }}
        path="/communications/new"
        search={param(params, "q")}
        notFound={Boolean(applicationId ?? customerId)}
        hrefFor={composerHref}
      />
    );
  }

  const category =
    z.enum(keysOf(CATEGORY_LABELS)).safeParse(param(params, "type")).data ?? suggestedCategory(context.facts);
  const languages = languagesFor(category);
  const asked = param(params, "language");
  const language = languages.find((option) => option === asked) ?? "en";
  const target = context.application ? { applicationId: context.application.id } : { customerId: context.customer.id };
  const available = keysOf(CATEGORY_LABELS).filter((option) => !whyUnavailable(option, context.facts));
  const unavailable = keysOf(CATEGORY_LABELS).filter((option) => !available.includes(option));
  const draft = renderDraft(category, language, context.facts);
  const warnings = draft === null ? [] : draftWarnings(category, context.facts);
  if (context.declinedOn) {
    warnings.unshift(
      `The customer said on ${formatDate(context.declinedOn)} that they do not want messages. Speak to them before you send one.`,
    );
  }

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
            {available.map((option) => (
              <Link
                key={option}
                href={composerHref({ ...target, category: option, language })}
                scroll={false}
                aria-current={option === category ? "page" : undefined}
                className={cn(
                  "focus-ring block rounded-lg px-3 py-2.5 transition-colors hover:bg-muted",
                  option === category && "bg-accent font-medium text-accent-foreground hover:bg-accent",
                )}
              >
                {CATEGORY_LABELS[option]}
              </Link>
            ))}
          </nav>
          {unavailable.length > 0 && (
            <div className="border-t">
              <Disclosure label={`Not possible now (${unavailable.length})`}>
                <ul className="space-y-3">
                  {unavailable.map((option) => (
                    <li key={option}>
                      {CATEGORY_LABELS[option]}
                      <span className="block text-xs text-muted-foreground">{whyUnavailable(option, context.facts)}</span>
                    </li>
                  ))}
                </ul>
              </Disclosure>
            </div>
          )}
        </Section>
        <div className="min-w-0 space-y-6">
          <OtherApplications context={context} />
          <Section
            id="draft"
            title="Draft, not reviewed"
            action={
              languages.length > 1 ? (
                <LinkTabs
                  label="Language"
                  tabs={languages.map((option) => ({
                    label: LANGUAGE_LABELS[option],
                    href: composerHref({ ...target, category, language: option }),
                    active: option === language,
                  }))}
                />
              ) : (
                <p className="text-xs text-muted-foreground">English only. Nobody has checked a translation yet.</p>
              )
            }
          >
            {draft === null ? (
              <EmptyState title="This message does not fit the application">{whyUnavailable(category, context.facts)}</EmptyState>
            ) : (
              <>
                {warnings.length > 0 && (
                  <ul className="space-y-1.5 border-b bg-warning-surface px-5 py-3 text-warning">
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
                  canSuggest={language === "en" && planWording(category, context.facts) !== null}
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
