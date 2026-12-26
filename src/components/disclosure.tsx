/** A form or detail that opens in place. Native element, so it works before scripts load. */
export function Disclosure({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <details className="group">
      <summary className="flex min-h-11 cursor-pointer items-center px-4 font-medium text-primary outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:min-h-10">
        {label}
      </summary>
      <div className="border-t bg-muted/30 p-4">{children}</div>
    </details>
  );
}
