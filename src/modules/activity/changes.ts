import { formatDate } from "@/lib/format";
import { EQUIPMENT_LABELS, FINANCING_LABELS, STATUS_LABELS } from "@/modules/applications/labels";

/** A value before and after an entry in the history. */
export type Change = { label: string; from: string; to: string };

/** One row of the audit log. `before` and `after` hold only the columns that changed. */
export type AuditRow = {
  at: string;
  application_id: string | null;
  entity: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
};

type Field = { column: string; label: string; format?: (value: unknown, nameOf: NameOf) => string };
type NameOf = (personId: string) => string;

const text = (value: unknown) => String(value);
const date = (value: unknown) => formatDate(String(value));
const time = (value: unknown) => String(value).slice(0, 5);
const person = (value: unknown, nameOf: NameOf) => nameOf(String(value));
const oneOf = (labels: Record<string, string>) => (value: unknown) => labels[String(value)] ?? String(value);

/** Which columns each kind of entry is about. Anything else that changed at the same moment is left out. */
const FIELDS: Record<string, { entity: string; fields: Field[] }> = {
  details_updated: {
    entity: "applications",
    fields: [
      { column: "utility_code", label: "DISCOM" },
      { column: "consumer_number", label: "Consumer number" },
      { column: "portal_application_no", label: "Portal application" },
      { column: "site_address", label: "Address" },
      { column: "site_city", label: "Town or city" },
      { column: "site_pincode", label: "PIN code" },
      { column: "capacity_kwp", label: "System size", format: (value) => `${value} kWp` },
      { column: "financing", label: "Paid for by", format: oneOf(FINANCING_LABELS) },
      { column: "owner_id", label: "Looked after by", format: person },
    ],
  },
  status_changed: {
    entity: "applications",
    fields: [{ column: "status", label: "Status", format: oneOf(STATUS_LABELS) }],
  },
  task_assigned: { entity: "tasks", fields: [{ column: "assignee_id", label: "Assigned to", format: person }] },
  task_rescheduled: {
    entity: "tasks",
    fields: [
      { column: "due_on", label: "Finish by", format: date },
      { column: "visit_on", label: "Visit", format: date },
      { column: "visit_from", label: "From", format: time },
      { column: "visit_to", label: "To", format: time },
    ],
  },
  equipment_changed: {
    entity: "application_equipment",
    fields: [
      { column: "kind", label: "Equipment type", format: oneOf(EQUIPMENT_LABELS) },
      { column: "make", label: "Make" },
      { column: "model", label: "Model" },
      { column: "quantity", label: "Quantity" },
      { column: "serial_numbers", label: "Serial numbers", format: (value) => (value as string[]).join(", ") },
    ],
  },
};

export const KINDS_WITH_CHANGES = Object.keys(FIELDS);
export const ENTITIES_WITH_CHANGES = [...new Set(Object.values(FIELDS).map(({ entity }) => entity))];

const isEmpty = (value: unknown) => value == null || value === "" || (Array.isArray(value) && value.length === 0);

/**
 * The previous and new values behind one entry. The entry and its audit row are written in one transaction, so they
 * carry the same time. When more than one row fits, nothing is shown rather than a value that may be another's.
 */
export function changesOf(
  entry: { kind: string; at: string; application_id: string },
  audit: readonly AuditRow[],
  nameOf: NameOf,
): Change[] {
  const about = FIELDS[entry.kind];
  if (!about) return [];
  const rows = audit.filter(
    (row) =>
      row.entity === about.entity &&
      row.at === entry.at &&
      row.application_id === entry.application_id &&
      about.fields.some(({ column }) => row.after && column in row.after),
  );
  if (rows.length !== 1) return [];
  const [{ before, after }] = rows;
  return about.fields
    .filter(({ column }) => after && column in after)
    .map(({ column, label, format = text }) => {
      const show = (value: unknown) => (isEmpty(value) ? "Not recorded" : format(value, nameOf));
      return { label, from: show(before?.[column]), to: show(after?.[column]) };
    });
}

/** The people named in the changes, so their names can be loaded in one request. */
export function peopleIn(audit: readonly AuditRow[]): string[] {
  return audit
    .flatMap(({ before, after }) => [before?.owner_id, after?.owner_id, before?.assignee_id, after?.assignee_id])
    .filter((id): id is string => typeof id === "string");
}
