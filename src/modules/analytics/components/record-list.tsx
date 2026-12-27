import { DataCell, DataRow, DataTable, RowArrow, RowLink } from "@/components/data-table";
import { formatDate, formatReference } from "@/lib/format";
import { CATEGORY_LABELS as MESSAGE_LABELS, type MessageCategory } from "@/modules/communications/labels";
import { figureInfo, type FigureName } from "../figures";
import { formatDays, type FigureRecord } from "../report";

const WHAT: Record<FigureRecord["kind"], string> = {
  application: "Stage", document: "Document", task: "Task", evidence: "Photo", message: "Message", customer: "Latest message",
};
const WHO: Record<FigureRecord["kind"], string> = {
  application: "Responsible", document: "Responsible", evidence: "Responsible", task: "Assigned to",
  message: "Reviewed by", customer: "Reviewed by",
};

function hrefOf({ kind, record_id: id, application_id: application }: FigureRecord): string {
  if (kind === "task") return `/tasks/${id}`;
  if (kind === "message") return `/communications/${id}`;
  if (kind === "customer") return `/customers/${id}`;
  if (kind === "document") return `/applications/${application}/documents?document=${id}`;
  return `/applications/${application}`;
}

/** The records behind one figure, one row for each thing counted. */
export function RecordList({ figure, records }: { figure: FigureName; records: FigureRecord[] }) {
  const { date, days } = figureInfo(figure);
  const { kind } = records[0];
  return (
    <DataTable
      columns={["Customer", WHAT[kind], WHO[kind], ...(date ? [date] : []), ...(days ? [{ label: days, align: "right" as const }] : [])]}
    >
      {records.map((record) => (
        <DataRow key={`${record.record_id} ${record.title}`}>
          <DataCell>
            <RowLink href={hrefOf(record)}>{record.customer_name}</RowLink>
            {record.reference_no !== null && (
              <span className="block font-mono text-xs text-muted-foreground">{formatReference(record.reference_no)}</span>
            )}
          </DataCell>
          <DataCell className="lg:max-w-sm">
            {record.title in MESSAGE_LABELS && (kind === "message" || kind === "customer")
              ? MESSAGE_LABELS[record.title as MessageCategory]
              : record.title}
          </DataCell>
          <DataCell>{record.person ?? <span className="text-muted-foreground">Nobody</span>}</DataCell>
          {date && (
            <DataCell className="tabular-nums">
              <span className="text-muted-foreground lg:hidden">{date}: </span>
              {record.happened_on ? formatDate(record.happened_on) : <span className="text-muted-foreground">No date</span>}
            </DataCell>
          )}
          {days && (
            <DataCell className="tabular-nums lg:text-right">
              <span className="text-muted-foreground lg:hidden">{days}: </span>
              {record.days === null ? <span className="text-muted-foreground">Closed</span> : formatDays(record.days)}
            </DataCell>
          )}
          <RowArrow />
        </DataRow>
      ))}
    </DataTable>
  );
}
