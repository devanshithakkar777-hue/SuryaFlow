import { MetricStrip } from "@/components/metric-strip";

/** The few figures to read first, at the top of a section. The tables below hold the same ones with their source. */
export function Headline({ children }: { children: React.ReactNode }) {
  return (
    <>
      <MetricStrip className="rounded-none border-0 border-b shadow-none">{children}</MetricStrip>
      <p className="border-b bg-muted/50 px-5 py-2.5 text-xs text-muted-foreground">
        A small test on synthetic documents.{" "}
        <a href="#limits" className="link">
          What these numbers do not show
        </a>
      </p>
    </>
  );
}
