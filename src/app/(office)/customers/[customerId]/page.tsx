import { Mail, Phone, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Avatar } from "@/components/avatar";
import { DetailList } from "@/components/detail-list";
import { LinkTabs } from "@/components/link-tabs";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { formatDate, todayInIndia } from "@/lib/format";
import { listHref, pageParam, param, type SearchParams } from "@/lib/search-params";
import { createClient } from "@/lib/supabase/server";
import { listActivity } from "@/modules/activity/queries";
import { CustomerMessages } from "@/modules/communications/components/customer-messages";
import { CustomerConsent } from "@/modules/customers/components/customer-consent";
import { CustomerForm } from "@/modules/customers/components/customer-form";
import { CustomerMessageList } from "@/modules/customers/components/customer-message-list";
import { CustomerNotes } from "@/modules/customers/components/customer-notes";
import {
  CustomerAttention,
  CustomerDocuments,
  CustomerInstallations,
  CustomerTasks,
} from "@/modules/customers/components/customer-sections";
import { CustomerTimeline } from "@/modules/customers/components/customer-timeline";
import { DuplicateList } from "@/modules/customers/components/duplicate-list";
import { describeRecords, getCustomerRecords, type CustomerRecords } from "@/modules/customers/records";
import { findPossibleDuplicates, getCustomerWorkspace, type CustomerDetail } from "@/modules/customers/workspace";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Customer" };

/** The first view of the history, and what "Show older entries" opens. */
const HISTORY_SIZES = [30, 200] as const;

type Props = { params: Promise<{ customerId: string }>; searchParams: SearchParams };

export default async function CustomerPage({ params, searchParams }: Props) {
  await requireMember(OFFICE_ROLES);
  const { customerId } = await params;
  if (!z.uuid().safeParse(customerId).success) notFound();
  const db = await createClient();
  const customer = await getCustomerWorkspace(db, customerId);
  if (!customer) notFound();

  const query = await searchParams;
  // A tab with nothing in it is not offered.
  const tabs: { key: string; label: string; count?: number }[] = [
    { key: "", label: "Summary" },
    ...(customer.documents.length > 0 ? [{ key: "documents", label: "Documents", count: customer.documents.length }] : []),
    ...(customer.tasks.length > 0 ? [{ key: "tasks", label: "Open tasks", count: customer.tasks.length }] : []),
    { key: "messages", label: "Messages" },
    { key: "history", label: "History" },
    { key: "details", label: "Edit details" },
  ];
  const requested = param(query, "tab");
  const tab = tabs.find((item) => item.key === requested)?.key ?? "";
  return (
    <>
      <PageHeader
        back={{ href: "/customers", label: "Customers" }}
        leading={<Avatar name={customer.full_name} className="size-12 text-base" />}
        title={customer.full_name}
        description={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a
              href={`tel:+91${customer.phone}`}
              className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-sm hover:text-foreground md:min-h-0"
            >
              <Phone className="size-3.5" aria-hidden />
              <span className="font-mono text-xs">{customer.phone}</span>
            </a>
            {customer.email && (
              <a
                href={`mailto:${customer.email}`}
                className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-sm hover:text-foreground md:min-h-0"
              >
                <Mail className="size-3.5" aria-hidden />
                {customer.email}
              </a>
            )}
          </span>
        }
        actions={
          <Button asChild>
            <Link href={`/applications/new?customer=${customer.id}`}>
              <Plus aria-hidden />
              New application
            </Link>
          </Button>
        }
      />
      <div className="mb-6 flex">
        <LinkTabs
          label="Customer"
          tabs={tabs.map(({ key, label, count }) => ({
            label,
            count,
            href: listHref(`/customers/${customer.id}`, { tab: key }),
            active: key === tab,
          }))}
        />
      </div>
      {tab === "" && (
        <Summary
          customer={customer}
          records={await getCustomerRecords(db, customer.id)}
          duplicates={await findPossibleDuplicates(db, asQuery(customer))}
        />
      )}
      {tab === "documents" && <CustomerDocuments customer={customer} />}
      {tab === "tasks" && <CustomerTasks customer={customer} today={todayInIndia()} />}
      {tab === "messages" && (
        <CustomerMessageList
          customerId={customer.id}
          page={pageParam(query)}
          hrefFor={(page) => listHref(`/customers/${customer.id}`, { tab, page })}
        />
      )}
      {tab === "history" && (
        <History
          customer={customer}
          records={await getCustomerRecords(db, customer.id)}
          limit={HISTORY_SIZES[param(query, "older") ? 1 : 0]}
        />
      )}
      {tab === "details" && (
        <Section id="details" title="Contact details">
          <div className="p-5">
            <CustomerForm
              customer={{
                id: customer.id,
                fullName: customer.full_name,
                phone: customer.phone,
                email: customer.email,
              }}
            />
          </div>
        </Section>
      )}
    </>
  );
}

const asQuery = (customer: CustomerDetail) => ({
  id: customer.id,
  fullName: customer.full_name,
  phone: customer.phone,
  email: customer.email,
});

type SummaryProps = {
  customer: CustomerDetail;
  records: CustomerRecords;
  duplicates: Awaited<ReturnType<typeof findPossibleDuplicates>>;
};

function Summary({ customer, records, duplicates }: SummaryProps) {
  const lastProgress = customer.applications
    .map((application) => application.last_progress_at)
    .sort()
    .at(-1);
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-6">
        <CustomerAttention customer={customer} />
        <CustomerInstallations customer={customer} />
        <CustomerMessages customerId={customer.id} customerName={customer.full_name} />
      </div>
      <div className="grid min-w-0 gap-6 md:max-xl:grid-cols-2 md:max-xl:items-start">
        <Section
          id="contact"
          title="Contact"
          action={
            <Link href={`/customers/${customer.id}?tab=details`} className="link inline-flex min-h-6 items-center text-xs max-md:min-h-11">
              Edit
            </Link>
          }
        >
          <DetailList
            items={[
              [
                "Mobile",
                <span key="p" className="font-mono text-xs">
                  {customer.phone}
                </span>,
              ],
              ["Email", customer.email ?? "Not recorded"],
              ["Customer since", formatDate(customer.created_at)],
              ["Last progress", lastProgress ? formatDate(lastProgress) : "None yet"],
            ]}
          />
        </Section>
        <Section id="notes" title="Notes about the customer">
          <CustomerNotes customerId={customer.id} notes={records.notes} />
        </Section>
        <Section id="consent" title="Consent">
          <CustomerConsent customerId={customer.id} consents={records.consents} today={todayInIndia()} />
        </Section>
        {duplicates.length > 0 && (
          <Section id="duplicates" title="Possible duplicates">
            <div className="space-y-3 px-5 py-4">
              <DuplicateList duplicates={duplicates} />
              <p className="text-xs text-muted-foreground">
                Families often share a number, so check before you act. SuryaFlow never merges customers.
              </p>
            </div>
          </Section>
        )}
      </div>
    </div>
  );
}

type HistoryProps = { customer: CustomerDetail; records: CustomerRecords; limit: number };

async function History({ customer, records, limit }: HistoryProps) {
  // One more than is shown, to know whether there is more.
  const activity = await Promise.all(
    customer.applications.map((application) => listActivity({ applicationId: application.id, limit: limit + 1 })),
  );
  const events = describeRecords(records);
  const more = events.length + activity.flat().length > limit;
  return (
    <Section id="history" title="History" note="Newest first. Entries cannot be edited">
      <CustomerTimeline records={events} activity={activity.flat()} limit={limit} />
      {more && (
        <p className="border-t px-5 py-3 text-muted-foreground">
          {limit < HISTORY_SIZES[1] ? (
            <Link href={listHref(`/customers/${customer.id}`, { tab: "history", older: "1" })} className="link">
              Show older entries
            </Link>
          ) : (
            `The latest ${limit} entries. Older ones are in each application.`
          )}
        </p>
      )}
    </Section>
  );
}
