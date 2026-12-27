import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { formatDate } from "@/lib/format";
import type { Database } from "@/lib/supabase/database.types";
import { keysOf } from "@/modules/applications/labels";
import {
  CHANGED_FIELD_LABELS,
  CONSENT_DECISION_LABELS,
  CONSENT_METHOD_LABELS,
  CONSENT_PURPOSE_LABELS,
  type ConsentPurpose,
} from "./labels";

// What staff recorded about the customer as a person. Every query runs with the member's own session.
type Db = SupabaseClient<Database>;

const changeSchema = z.object({
  id: z.number(),
  at: z.string(),
  // Null when the server added the customer.
  actor_id: z.string().nullable(),
  field: z.enum(["added", ...keysOf(CHANGED_FIELD_LABELS)]),
  old_value: z.string().nullable(),
  new_value: z.string().nullable(),
});
export type CustomerChange = z.infer<typeof changeSchema>;

/** When a customer was added and every later change of name, mobile number or email, newest first. */
export async function listCustomerChanges(db: Db, customerId: string): Promise<CustomerChange[]> {
  const { data, error } = await db.rpc("customer_changes", { p_customer_id: customerId });
  if (error) throw new Error("Could not load the changes", { cause: error });
  return z.array(changeSchema).parse(data);
}

const consentSchema = z.object({
  id: z.string(),
  purpose: z.enum(keysOf(CONSENT_PURPOSE_LABELS)),
  decision: z.enum(keysOf(CONSENT_DECISION_LABELS)),
  decided_on: z.string(),
  method: z.enum(keysOf(CONSENT_METHOD_LABELS)),
  note: z.string().nullable(),
  recorded_by: z.string(),
  recorded_at: z.string(),
});
export type Consent = z.infer<typeof consentSchema>;

/** Notes, consent and changes of one customer, with the names of the people who recorded them. */
export async function getCustomerRecords(db: Db, customerId: string) {
  const [notes, consents, changes] = await Promise.all([
    db
      .from("customer_notes")
      .select("id, body, created_by, created_at")
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false }),
    db
      .from("customer_consents")
      .select("id, purpose, decision, decided_on, method, note, recorded_by, recorded_at")
      .eq("customer_id", customerId)
      .order("recorded_at", { ascending: false }),
    listCustomerChanges(db, customerId),
  ]);
  if (notes.error) throw new Error("Could not load the notes", { cause: notes.error });
  if (consents.error) throw new Error("Could not load the consent record", { cause: consents.error });
  const decisions = z.array(consentSchema).parse(consents.data);

  const ids = [
    ...notes.data.map((note) => note.created_by),
    ...decisions.map((consent) => consent.recorded_by),
    ...changes.flatMap((change) => change.actor_id ?? []),
  ];
  const people = await db.from("profiles").select("id, full_name").in("id", [...new Set(ids)]);
  if (people.error) throw new Error("Could not load the team", { cause: people.error });
  const names = new Map(people.data.map((person) => [person.id, person.full_name]));
  const nameOf = (id: string | null) => (id ? (names.get(id) ?? "Former member") : "SuryaFlow setup");
  return {
    notes: notes.data.map((note) => ({ ...note, author: nameOf(note.created_by) })),
    consents: decisions.map((consent) => ({ ...consent, author: nameOf(consent.recorded_by) })),
    changes: changes.map((change) => ({ ...change, author: nameOf(change.actor_id) })),
  };
}
export type CustomerRecords = Awaited<ReturnType<typeof getCustomerRecords>>;

/** The entry that counts for each purpose: the newest. Null when nobody has asked yet. */
export function currentConsent<T extends Consent>(newestFirst: T[]) {
  return keysOf(CONSENT_PURPOSE_LABELS).map((purpose) => ({
    purpose: purpose as ConsentPurpose,
    latest: newestFirst.find((consent) => consent.purpose === purpose) ?? null,
  }));
}

export type RecordEvent = { key: string; kind: "added" | "changed" | "note" | "consent"; at: string; author: string; text: string };

/** The same records as sentences that follow a person's name, newest first. */
export function describeRecords({ notes, consents, changes }: CustomerRecords): RecordEvent[] {
  const value = (text: string | null) => text || "empty";
  return [
    ...notes.map((note) => ({
      key: note.id,
      kind: "note" as const,
      at: note.created_at,
      author: note.author,
      text: `added a note: ${note.body}`,
    })),
    ...consents.map((consent) => ({
      key: consent.id,
      kind: "consent" as const,
      at: consent.recorded_at,
      author: consent.author,
      text:
        `recorded "${CONSENT_PURPOSE_LABELS[consent.purpose]}": ${CONSENT_DECISION_LABELS[consent.decision].toLowerCase()} on ` +
        `${formatDate(consent.decided_on)}, ${CONSENT_METHOD_LABELS[consent.method].toLowerCase()}` +
        (consent.note ? `. ${consent.note}` : ""),
    })),
    ...changes.map((change) => ({
      key: `${change.id}-${change.field}`,
      kind: change.field === "added" ? ("added" as const) : ("changed" as const),
      at: change.at,
      author: change.author,
      text:
        change.field === "added"
          ? "added the customer"
          : `changed the ${CHANGED_FIELD_LABELS[change.field]} from ${value(change.old_value)} to ${value(change.new_value)}`,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));
}
