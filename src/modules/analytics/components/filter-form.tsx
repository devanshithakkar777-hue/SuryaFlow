import Link from "next/link";
import { SelectField } from "@/components/select-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AnalyticsFilters } from "../filters";

type Option = { value: string; label: string };
type Props = {
  view: "now" | "period";
  filters: AnalyticsFilters;
  today: string;
  people: Option[];
  utilities: Option[];
  problems: string[];
  filtered: boolean;
};

/** Only the filters that change something in this view are shown. The others stay in the address. */
export function FilterForm({ view, filters, today, people, utilities, problems, filtered }: Props) {
  const isPeriod = view === "period";
  return (
    <form
      action="/analytics"
      aria-label="Filter the figures"
      className="surface grid grid-cols-2 items-end gap-3 px-5 py-4 lg:flex lg:flex-wrap"
    >
      {isPeriod ? (
        <>
          <input type="hidden" name="view" value="period" />
          {(["from", "to"] as const).map((name) => (
            <div key={name} className="min-w-0 space-y-1.5 lg:w-40">
              <Label htmlFor={name}>{name === "from" ? "Period from" : "Period to"}</Label>
              <Input key={filters[name]} id={name} name={name} type="date" max={today} required defaultValue={filters[name]} />
            </div>
          ))}
          <input type="hidden" name="status" value={filters.status} />
        </>
      ) : (
        <>
          <input type="hidden" name="from" value={filters.from} />
          <input type="hidden" name="to" value={filters.to} />
          <div className="min-w-0 lg:w-40">
            <SelectField
              name="status"
              label="Status"
              placeholder="All active"
              defaultValue={filters.status}
              options={[
                { value: "open", label: "Open" },
                { value: "on_hold", label: "On hold" },
              ]}
            />
          </div>
        </>
      )}
      <div className="min-w-0 lg:w-48">
        <SelectField name="person" label="Person" placeholder="Everyone" defaultValue={filters.personId} options={people} />
      </div>
      <div className="min-w-0 lg:w-56">
        <SelectField name="discom" label="DISCOM" placeholder="All" defaultValue={filters.utility} options={utilities} />
      </div>
      <div className="flex gap-1">
        <Button type="submit" variant="outline">
          Apply
        </Button>
        {filtered && (
          <Button asChild variant="ghost">
            <Link href={isPeriod ? "/analytics?view=period" : "/analytics"} prefetch={false}>
              Clear
            </Link>
          </Button>
        )}
      </div>
      {problems.length > 0 && (
        <p role="alert" className="col-span-2 w-full text-destructive">
          {problems.join(" ")}
        </p>
      )}
    </form>
  );
}
