/** Says on every page of a demo workspace that its records are made up. */
export function DemoNotice() {
  return (
    <p
      title="No real customers, documents or applications"
      className="ml-auto shrink-0 rounded-full border border-solar/40 bg-solar-surface px-2.5 py-1 text-xs font-medium text-warning"
    >
      Synthetic data
    </p>
  );
}
