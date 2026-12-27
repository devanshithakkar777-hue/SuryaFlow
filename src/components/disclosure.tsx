import { ChevronRight } from "lucide-react";

/** A form or detail that opens in place. Native element, so it works before scripts load. */
export function Disclosure({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <details className="group/details">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-5 font-medium text-primary transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-open/details:rotate-90"
          aria-hidden
        />
        {label}
      </summary>
      <div className="border-t bg-muted/50 p-5">{children}</div>
    </details>
  );
}
