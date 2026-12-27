import { formatDate } from "@/lib/format";
import { MIN_WEEKS, type Report } from "../report";

/** Applications added and completed per whole week, on one scale. */
export function WeeklyChart({ weeks }: { weeks: Report["weeks"] }) {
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
      <table className="sr-only">
        <caption>Applications added and completed by week</caption>
        <thead>
          <tr>
            <th scope="col">Week starting</th>
            <th scope="col">Added</th>
            <th scope="col">Completed</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week.starts_on}>
              <th scope="row">{formatDate(week.starts_on)}</th>
              <td>{week.added}</td>
              <td>{week.completed}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
