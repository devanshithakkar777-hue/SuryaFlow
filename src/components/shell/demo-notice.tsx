/** Says on every page of a demo workspace that its records are made up. */
export function DemoNotice() {
  return (
    <p
      title="No real customers, documents or applications"
      className="shrink-0 rounded-sm border border-solar/40 bg-solar-surface px-2 py-0.5 text-xs font-medium text-warning"
    >
      Synthetic<span className="max-sm:sr-only"> data</span>
    </p>
  );
}
