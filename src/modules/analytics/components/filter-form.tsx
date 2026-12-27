import Link from "next/link";
import { SelectField } from "@/components/select-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AnalyticsFilters } from "../filters";

type Option = { value: string; label: string };
type Props = {
  filters: AnalyticsFilters;
  today: string;
  people: Option[];
  utilities: Option[];
  problems: string[];
  filtered: boolean;
};

/** Filters live in the address, so a view can be shared and the back button works. */
export function FilterForm({ filters, today, people, utilities, problems, filtered }: Props) {
  return (
    <form aria-label="Filter the figures" className="surface grid grid-cols-2 items-end gap-3 px-5 py-4 lg:flex lg:flex-wrap">
      {(["from", "to"] as const).map((name) => (
        <div key={name} className="min-w-0 space-y-1.5 lg:w-40">
          <Label htmlFor={name}>{name === "from" ? "Period from" : "Period to"}</Label>
          <Input key={filters[name]} id={name} name={name} type="date" max={today} required defaultValue={filters[name]} />
        </div>
      ))}
      <div className="min-w-0 lg:w-44">
        <SelectField name="person" label="Person" placeholder="Everyone" defaultValue={filters.personId} options={people} />
      </div>
      <div className="min-w-0 lg:w-36">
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
      <div className="min-w-0 lg:w-56">
        <SelectField name="discom" label="DISCOM" placeholder="All" defaultValue={filters.utility} options={utilities} />
      </div>
      <div className="flex gap-1">
        <Button type="submit" variant="outline">
          Apply
        </Button>
        {filtered && (
          <Button asChild variant="ghost">
            <Link href="/analytics" prefetch={false}>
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
