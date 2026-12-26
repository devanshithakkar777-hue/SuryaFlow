import { Search } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  label: string;
  placeholder: string;
  value: string;
  /** Where to go to remove every filter. Set it only while a filter is active. */
  clearHref?: string;
  children?: React.ReactNode;
};

/** Search and filters kept in the address, so a view can be shared and the back button works. */
export function SearchForm({ label, placeholder, value, clearHref, children }: Props) {
  return (
    <form role="search" aria-label={label} className="flex flex-wrap items-end gap-3 border-b px-5 py-4">
      <div className="min-w-60 flex-1 space-y-1.5">
        <Label htmlFor="q">{label}</Label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input id="q" name="q" type="search" placeholder={placeholder} defaultValue={value} className="pl-9" />
        </div>
      </div>
      {children}
      <div className="flex gap-1">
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
    </form>
  );
}
