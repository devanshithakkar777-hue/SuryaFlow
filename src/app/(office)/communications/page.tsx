import { MessageSquareText, PenLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { DataCell, DataRow, DataTable, RowArrow, RowLink } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { SearchForm } from "@/components/search-form";
import { SelectField } from "@/components/select-field";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { formatDate, formatDateTime, formatReference } from "@/lib/format";
import { listHref, pageParam, param, type SearchParams } from "@/lib/search-params";
import { keysOf, toOptions } from "@/modules/applications/labels";
import { CommunicationTabs } from "@/modules/communications/components/communication-tabs";
import { MessageStatus } from "@/modules/communications/components/message-status";
import {
  CATEGORY_LABELS,
  CHANNEL_LABELS,
  LANGUAGE_LABELS,
  MESSAGE_STATUS_LABELS,
} from "@/modules/communications/labels";
import { listMessages, MESSAGE_PAGE_SIZE } from "@/modules/communications/queries";
import { OFFICE_ROLES } from "@/modules/identity/roles";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Messages" };

const statusFilter = z.enum(["all", ...keysOf(MESSAGE_STATUS_LABELS)]).catch("all");

export default async function MessagesPage({ searchParams }: { searchParams: SearchParams }) {
  await requireMember(OFFICE_ROLES);
  const params = await searchParams;
  const search = param(params, "q");
  const status = statusFilter.parse(param(params, "status"));
  const page = pageParam(params);
  const { messages, total } = await listMessages({ search, status, page });
  const filtered = search !== "" || status !== "all";
  return (
    <>
      <PageHeader
        title="Messages"
        description="Messages your office has checked. You send them yourself; SuryaFlow does not send or track delivery."
        actions={
          <Button asChild>
            <Link href="/communications/new">
              <PenLine aria-hidden />
              Write a message
            </Link>
          </Button>
        }
      />
      <CommunicationTabs current="messages" />
      <div className="surface overflow-clip">
        <SearchForm
          label="Find messages"
          placeholder="Customer, mobile or SF number"
          value={search}
          clearHref={filtered ? "/communications" : undefined}
        >
          <div className="w-full sm:w-60">
            <SelectField
              name="status"
              label="Status"
              defaultValue={status}
              options={[{ value: "all", label: "Any status" }, ...toOptions(MESSAGE_STATUS_LABELS)]}
            />
          </div>
        </SearchForm>
        {messages.length === 0 ? (
          <EmptyState icon={MessageSquareText} title={filtered ? "No message matches" : "No messages yet"}>
            {filtered ? "Change the search or the status." : "Write one from here, or from a customer or application."}
          </EmptyState>
        ) : (
          <DataTable columns={["Customer", "Message", "Checked by", "Status"]}>
            {messages.map((message) => (
              <DataRow key={message.id}>
                <DataCell>
                  <RowLink href={`/communications/${message.id}`}>{message.customer_name}</RowLink>
                  <span className="block font-mono text-xs text-muted-foreground">
                    {message.reference_no === null ? "No application" : formatReference(message.reference_no)}
                  </span>
                </DataCell>
                <DataCell>
                  {CATEGORY_LABELS[message.category]}
                  <span className="block text-xs text-muted-foreground">{LANGUAGE_LABELS[message.language]}</span>
                </DataCell>
                <DataCell>
                  {message.author}
                  <span className="block text-xs text-muted-foreground">{formatDateTime(message.reviewed_at)}</span>
                </DataCell>
                <DataCell>
                  <MessageStatus status={message.status} />
                  {message.channel && message.sent_on && (
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {CHANNEL_LABELS[message.channel]}, {formatDate(message.sent_on)}
                    </span>
                  )}
                </DataCell>
                <RowArrow />
              </DataRow>
            ))}
          </DataTable>
        )}
        <Pager
          page={page}
          pageSize={MESSAGE_PAGE_SIZE}
          total={total}
          hrefFor={(target) => listHref("/communications", { q: search, status, page: target })}
        />
      </div>
    </>
  );
}
