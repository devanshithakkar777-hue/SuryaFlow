import "server-only";
import { z } from "zod";
import { containsPattern } from "@/lib/search-params";
import { createClient } from "@/lib/supabase/server";
import { getApplication, type ApplicationDetail } from "@/modules/applications/queries";
import { keysOf } from "@/modules/applications/labels";
import { getCustomer } from "@/modules/customers/queries";
import { applicationFacts, firstName, type MessageFacts } from "./facts";
import {
  CATEGORY_LABELS,
  CHANNEL_LABELS,
  LANGUAGE_LABELS,
  MESSAGE_STATUS_LABELS,
  type MessageCategory,
  type MessageLanguage,
  type MessageStatus,
} from "./labels";
import { draftWarnings, renderDraft, whyUnavailable } from "./templates";

export const MESSAGE_PAGE_SIZE = 25;

type Customer = { id: string; fullName: string; phone: string };
export type MessageContext = {
  customer: Customer;
  /** For the staff panel only. Templates read `facts`, never this. */
  application: ApplicationDetail | null;
  facts: MessageFacts;
  /** The day the customer said they want no messages, when that is their latest recorded decision. */
  declinedOn: string | null;
};

async function getInstaller() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("organisations").select("name, contact_phone").single();
  if (error) throw new Error("Could not load your company", { cause: error });
  return data;
}

export const getContactPhone = async () => (await getInstaller()).contact_phone;

async function getDeclinedOn(customerId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customer_consents")
    .select("decision, decided_on")
    .eq("customer_id", customerId)
    .eq("purpose", "messages")
    .order("recorded_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Could not load what the customer agreed to", { cause: error });
  return data && data.decision !== "agreed" ? data.decided_on : null;
}

/** The case a message is about, or null when the caller cannot see it. */
export async function getMessageContext(
  target: { applicationId: string } | { customerId: string },
): Promise<MessageContext | null> {
  const forApplication = "applicationId" in target;
  const [installer, application, onlyCustomer] = await Promise.all([
    getInstaller(),
    forApplication ? getApplication(target.applicationId) : null,
    forApplication ? null : getCustomer(target.customerId),
  ]);
  const customer = application?.customers ?? onlyCustomer;
  if (!customer) return null;
  return {
    declinedOn: await getDeclinedOn(customer.id),
    customer: { id: customer.id, fullName: customer.full_name, phone: customer.phone },
    application,
    facts: {
      customerFirstName: firstName(customer.full_name),
      installerName: installer.name,
      contactPhone: installer.contact_phone,
      application: application && applicationFacts(application),
    },
  };
}

/** A draft for one application, for other parts of the app that offer to write to the customer. */
export async function getMessageDraft(
  applicationId: string,
  category: MessageCategory,
  language: MessageLanguage = "en",
) {
  const context = await getMessageContext({ applicationId });
  if (!context) return null;
  return {
    text: renderDraft(category, language, context.facts),
    unavailableBecause: whyUnavailable(category, context.facts),
    warnings: draftWarnings(category, context.facts),
    href: composerHref({ applicationId, category, language }),
  };
}

export function composerHref(target: {
  applicationId?: string;
  customerId?: string;
  category?: MessageCategory;
  language?: MessageLanguage;
}) {
  const query = new URLSearchParams();
  if (target.applicationId) query.set("application", target.applicationId);
  else if (target.customerId) query.set("customer", target.customerId);
  if (target.category) query.set("type", target.category);
  if (target.language) query.set("language", target.language);
  return `/communications/new?${query}`;
}

const messageRowSchema = z.object({
  id: z.string(),
  customer_id: z.string(),
  application_id: z.string().nullable(),
  customer_name: z.string(),
  reference_no: z.number().nullable(),
  category: z.enum(keysOf(CATEGORY_LABELS)),
  language: z.enum(keysOf(LANGUAGE_LABELS)),
  status: z.enum(keysOf(MESSAGE_STATUS_LABELS)),
  channel: z.enum(keysOf(CHANNEL_LABELS)).nullable(),
  sent_on: z.string().nullable(),
  reviewed_by: z.string(),
  reviewed_at: z.string(),
  case_changed_since: z.boolean().nullable(),
  wording: z.enum(["template", "ai"]),
});
export type MessageRow = z.infer<typeof messageRowSchema> & { author: string };

const ROW_COLUMNS =
  "id, customer_id, application_id, customer_name, reference_no, category, language, status, channel, sent_on, reviewed_by, reviewed_at, case_changed_since, wording";

async function namesOf(ids: string[]) {
  if (ids.length === 0) return new Map<string, string>();
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("id, full_name").in("id", [...new Set(ids)]);
  if (error) throw new Error("Could not load the team", { cause: error });
  return new Map(data.map((person) => [person.id, person.full_name]));
}

export type MessageFilters = {
  search?: string;
  status?: MessageStatus | "all";
  customerId?: string;
  applicationId?: string;
  page?: number;
  pageSize?: number;
};

export async function listMessages(filters: MessageFilters) {
  const { page = 1, pageSize = MESSAGE_PAGE_SIZE } = filters;
  const supabase = await createClient();
  let query = supabase
    .from("customer_message_list")
    .select(ROW_COLUMNS, { count: "exact" })
    .order("reviewed_at", { ascending: false })
    .order("id")
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (filters.search) query = query.like("search_text", containsPattern(filters.search));
  if (filters.status && filters.status !== "all") query = query.eq("status", filters.status);
  if (filters.applicationId) query = query.eq("application_id", filters.applicationId);
  else if (filters.customerId) query = query.eq("customer_id", filters.customerId);
  const { data, error, count } = await query;
  // PGRST103: the page is past the end, for example after a filter change.
  if (error && error.code !== "PGRST103") throw new Error("Could not load the messages", { cause: error });
  const rows = z.array(messageRowSchema).parse(data ?? []);
  const names = await namesOf(rows.map((row) => row.reviewed_by));
  return {
    messages: rows.map((row): MessageRow => ({ ...row, author: names.get(row.reviewed_by) ?? "Former member" })),
    total: count ?? 0,
  };
}

/** One saved message with everything recorded about it, or null when it does not exist here. */
export async function getMessage(id: string) {
  const supabase = await createClient();
  const [message, events] = await Promise.all([
    supabase.from("customer_message_list").select(`${ROW_COLUMNS}, body`).eq("id", id).maybeSingle(),
    supabase
      .from("customer_message_events")
      .select("id, kind, channel, sent_on, note, recorded_by, recorded_at")
      .eq("message_id", id)
      .order("id", { ascending: false }),
  ]);
  if (message.error || events.error) {
    throw new Error("Could not load the message", { cause: message.error ?? events.error });
  }
  if (!message.data) return null;
  const row = messageRowSchema.extend({ body: z.string() }).parse(message.data);
  const names = await namesOf([row.reviewed_by, ...events.data.map((event) => event.recorded_by)]);
  const nameOf = (person: string) => names.get(person) ?? "Former member";
  return {
    ...row,
    author: nameOf(row.reviewed_by),
    events: events.data.map((event) => ({ ...event, author: nameOf(event.recorded_by) })),
  };
}
export type SavedMessage = NonNullable<Awaited<ReturnType<typeof getMessage>>>;
