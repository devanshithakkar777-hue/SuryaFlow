import { PhoneIncoming } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { DataCell, DataRow, DataTable, RowArrow, RowLink } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { SearchForm } from "@/components/search-form";
import { SelectField } from "@/components/select-field";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatReference } from "@/lib/format";
import { listHref, pageParam, param, type SearchParams } from "@/lib/search-params";
import { keysOf, toOptions } from "@/modules/applications/labels";
import { CommunicationTabs } from "@/modules/communications/components/communication-tabs";
import { contactTime } from "@/modules/communications/components/contact-item";
import { CONTACT_PAGE_SIZE, listContacts } from "@/modules/communications/contacts";
import { CONTACT_CHANNEL_LABELS, CONTACT_TOPIC_LABELS } from "@/modules/communications/labels";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Contact from customers" };

const topicFilter = z.enum(["all", ...keysOf(CONTACT_TOPIC_LABELS)]).catch("all");

export default async function ContactsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireMember(OFFICE_ROLES);
  const params = await searchParams;
  const search = param(params, "q");
  const topic = topicFilter.parse(param(params, "topic"));
  const page = pageParam(params);
  const { contacts, total } = await listContacts({ search, topic, page });
  const filtered = search !== "" || topic !== "all";
  return (
    <>
      <PageHeader
        title="Contact from customers"
        description="Calls, visits and messages your office received. Staff write these notes; nothing is recorded by itself."
        actions={
          <Button asChild>
            <Link href="/communications/contacts/new">
              <PhoneIncoming aria-hidden />
              Log contact
            </Link>
          </Button>
        }
      />
      <CommunicationTabs current="contacts" />
      <div className="surface overflow-clip">
        <SearchForm
          label="Find contact"
          placeholder="Customer, mobile, caller or SF number"
          value={search}
          clearHref={filtered ? "/communications/contacts" : undefined}
        >
          <div className="w-full sm:w-60">
            <SelectField
              name="topic"
              label="About"
              defaultValue={topic}
              options={[{ value: "all", label: "Anything" }, ...toOptions(CONTACT_TOPIC_LABELS)]}
            />
          </div>
        </SearchForm>
        {contacts.length === 0 ? (
          <EmptyState icon={PhoneIncoming} title={filtered ? "No contact matches" : "No contact logged yet"}>
            {filtered
              ? "Change the search or what it was about."
              : "Log a call, visit or message, so the next person knows what the customer said."}
          </EmptyState>
        ) : (
          <DataTable columns={["Customer", "What it was about", "When", "Noted by"]}>
            {contacts.map((contact) => (
              <DataRow key={contact.id}>
                <DataCell>
                  <RowLink href={`/communications/contacts/${contact.id}`}>{contact.customer_name}</RowLink>
                  <span className="block font-mono text-xs text-muted-foreground">
                    {contact.reference_no === null ? "No application" : formatReference(contact.reference_no)}
                  </span>
                </DataCell>
                <DataCell className="lg:max-w-md">
                  {CONTACT_TOPIC_LABELS[contact.topic]}
                  {contact.withdrawn_at ? (
                    <span className="mt-1 block">
                      <Badge>Marked as wrong</Badge>
                    </span>
                  ) : (
                    <span className="line-clamp-2 text-xs break-words text-muted-foreground">{contact.summary}</span>
                  )}
                </DataCell>
                <DataCell>
                  {contactTime(contact)}
                  <span className="block text-xs text-muted-foreground">
                    {CONTACT_CHANNEL_LABELS[contact.channel]}
                    {contact.contact_name && `, ${contact.contact_name}`}
                  </span>
                </DataCell>
                <DataCell>{contact.recorded_by_name}</DataCell>
                <RowArrow />
              </DataRow>
            ))}
          </DataTable>
        )}
        <Pager
          page={page}
          pageSize={CONTACT_PAGE_SIZE}
          total={total}
          hrefFor={(target) => listHref("/communications/contacts", { q: search, topic, page: target })}
        />
      </div>
    </>
  );
}
