export function SkipLink() {
  return (
    <a
      href="#content"
      className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:m-2 focus:rounded-md focus:border focus:bg-card focus:px-3 focus:py-2"
    >
      Skip to content
    </a>
  );
}
