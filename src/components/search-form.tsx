import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { FilterToolbar } from "./filter-toolbar";
import { SearchInput } from "./search-input";

type Props = {
  label: string;
  placeholder: string;
  value: string;
  /** Where to go to remove every filter. Set it only while a filter is active. */
  clearHref?: string;
  /** More filters, usually SelectFields. */
  children?: React.ReactNode;
};

/** A search box with optional filters above a list. */
export function SearchForm({ label, placeholder, value, clearHref, children }: Props) {
  return (
    <FilterToolbar label={label}>
      <div className="flex min-w-0 basis-full items-end gap-2">
        <div className="min-w-0 flex-1 space-y-1.5">
          <Label htmlFor="q">{label}</Label>
          <SearchInput key={value} id="q" name="q" placeholder={placeholder} defaultValue={value} />
        </div>
        <Button type="submit" variant="outline">
          Search
        </Button>
        {clearHref && (
          <Button asChild variant="ghost">
            <Link href={clearHref} prefetch={false}>
              Clear
            </Link>
          </Button>
        )}
      </div>
      {children}
    </FilterToolbar>
  );
}
