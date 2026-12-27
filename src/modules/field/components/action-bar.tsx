/**
 * Holds the one main action of a page above the bottom navigation, within reach of a thumb. The space
 * it covers is kept free at the end of the page.
 */
export function ActionBar({ children }: { children: React.ReactNode }) {
  return (
    <div
      data-action-bar
      className="fixed inset-x-0 bottom-[calc(4rem+1px+env(safe-area-inset-bottom))] z-10 border-t bg-card shadow-raised"
    >
      <div className="mx-auto max-w-xl space-y-2 px-4 py-3 [&>div:empty]:hidden">{children}</div>
    </div>
  );
}
