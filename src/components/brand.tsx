/** The rising sun over panel rows. Keep in step with src/app/icon.svg. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-brand-mark" />
      <path d="M9 17a7 7 0 0 1 14 0z" className="fill-solar" />
      <path d="M7 20.5h18M10 24.5h12" className="stroke-white" strokeWidth="2" strokeLinecap="round" fill="none" />
    </svg>
  );
}
