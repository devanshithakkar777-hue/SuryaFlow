import Link from "next/link";
import { Button } from "@/components/ui/button";

type Props = { page: number; pageSize: number; total: number; hrefFor: (page: number) => string };

export function Pager({ page, pageSize, total, hrefFor }: Props) {
  if (total <= pageSize && page === 1) return null;
  const last = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-3 border-t px-4 py-2.5">
      <p className="text-xs text-muted-foreground">
        Page {page} of {last}, {total} in total
      </p>
      <div className="flex gap-2">
        {page > 1 && (
          <Button asChild variant="outline" size="sm">
            <Link href={hrefFor(page - 1)}>Previous</Link>
          </Button>
        )}
        {page < last && (
          <Button asChild variant="outline" size="sm">
            <Link href={hrefFor(page + 1)}>Next</Link>
          </Button>
        )}
      </div>
    </nav>
  );
}
