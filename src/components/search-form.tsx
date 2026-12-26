import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Props = { label: string; placeholder: string; value: string; children?: React.ReactNode };

/** Search and filters kept in the address, so a view can be shared and the back button works. */
export function SearchForm({ label, placeholder, value, children }: Props) {
  return (
    <form role="search" className="flex flex-wrap items-end gap-3 border-b px-4 py-3">
      <div className="min-w-52 flex-1 space-y-1.5">
        <Label htmlFor="q">{label}</Label>
        <Input id="q" name="q" type="search" placeholder={placeholder} defaultValue={value} />
      </div>
      {children}
      <Button type="submit" variant="outline">
        Search
      </Button>
    </form>
  );
}
