import type { Metadata } from "next";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { todayInIndia } from "@/lib/format";
import { param, type SearchParams } from "@/lib/search-params";
import { CasePanel } from "@/modules/communications/components/case-panel";
import { CasePicker } from "@/modules/communications/components/case-picker";
import { ContactForm } from "@/modules/communications/components/contact-form";
import { contactHref } from "@/modules/communications/contacts";
import { getMessageContext } from "@/modules/communications/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Log contact" };

const back = { href: "/communications/contacts", label: "Contact from customers" };

export default async function NewContactPage({ searchParams }: { searchParams: SearchParams }) {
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
        title="Log contact"
        back={back}
        path="/communications/contacts/new"
        search={param(params, "q")}
        notFound={Boolean(applicationId ?? customerId)}
        hrefFor={contactHref}
      />
    );
  }
  const reference = context.facts.application?.reference;
  return (
    <>
      <PageHeader
        back={back}
        title="Log contact"
        description={`From ${context.customer.fullName}${reference ? `, about ${reference}` : ""}`}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Section id="contact" title="What happened" note="Cannot be edited later">
          <ContactForm
            customerId={context.customer.id}
            customerName={context.customer.fullName}
            applicationId={context.application?.id ?? null}
            today={todayInIndia()}
          />
        </Section>
        <div className="min-w-0 space-y-6">
          <CasePanel context={context} />
        </div>
      </div>
    </>
  );
}
