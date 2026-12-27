import { Disclosure } from "@/components/disclosure";
import { formatDate } from "@/lib/format";
import { recordsHref } from "../figures";
import { addDays, type AnalyticsFilters } from "../filters";
import { MIN_WEEKS, type Report } from "../report";
import { CountLink } from "./count-link";

/** Applications added and completed per whole week, on one scale. */
export function WeeklyChart({ weeks, filters }: { weeks: Report["weeks"]; filters: AnalyticsFilters }) {
  if (weeks.length < MIN_WEEKS) {
    return (
      <p className="px-5 py-6 text-muted-foreground">
        {weeks.length} of {MIN_WEEKS} whole weeks of records in this period. A trend needs at least {MIN_WEEKS}.
      </p>
    );
  }
  const most = Math.max(...weeks.flatMap((week) => [week.added, week.completed]));
  if (most === 0) {
    return <p className="px-5 py-6 text-muted-foreground">No applications were added or completed in these weeks.</p>;
  }
  const height = (value: number) => ({ height: `${(100 * value) / most}%` });
  const every = Math.ceil(weeks.length / 6);
  return (
    <figure className="space-y-3 px-5 py-5">
      <figcaption className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-chart-1" aria-hidden /> Added to SuryaFlow
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-chart-2" aria-hidden /> Completed
        </span>
        <span className="ml-auto">Highest week: {most}</span>
      </figcaption>
      <div className="flex h-36 items-end gap-1 border-b md:gap-2" aria-hidden>
        {weeks.map((week) => (
          <div
            key={week.starts_on}
            title={`Week of ${formatDate(week.starts_on)}: ${week.added} added, ${week.completed} completed`}
            className="flex h-full min-w-0 flex-1 items-end justify-center gap-0.5 hover:bg-muted"
          >
            <span className="w-full max-w-4 rounded-t bg-chart-1" style={height(week.added)} />
            <span className="w-full max-w-4 rounded-t bg-chart-2" style={height(week.completed)} />
          </div>
        ))}
      </div>
      <div className="flex gap-1 text-xs text-muted-foreground md:gap-2" aria-hidden>
        {weeks.map((week, index) => (
          <span key={week.starts_on} className="relative h-4 min-w-0 flex-1">
            {index % every === 0 && (
              <span className="absolute left-0 whitespace-nowrap">{formatDate(week.starts_on).slice(0, 6)}</span>
            )}
          </span>
        ))}
      </div>
      <Disclosure label="Show the numbers by week">
        <table className="w-full max-w-md text-left">
          <caption className="sr-only">Applications added and completed by week</caption>
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="py-1 font-medium">Week starting</th>
              <th scope="col" className="py-1 text-right font-medium">Added</th>
              <th scope="col" className="py-1 text-right font-medium">Completed</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => {
              const only = { ...filters, from: week.starts_on, to: addDays(week.starts_on, 6) };
              const label = `in the week of ${formatDate(week.starts_on)}`;
              return (
                <tr key={week.starts_on} className="border-t">
                  <th scope="row" className="py-1.5 font-normal">{formatDate(week.starts_on)}</th>
                  <td className="py-1.5 text-right">
                    <CountLink value={week.added} href={recordsHref("added", only)} label={`added ${label}`} />
                  </td>
                  <td className="py-1.5 text-right">
                    <CountLink value={week.completed} href={recordsHref("completed", only)} label={`completed ${label}`} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Disclosure>
    </figure>
  );
}
