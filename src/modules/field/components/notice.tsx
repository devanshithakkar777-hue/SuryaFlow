import { cn } from "@/lib/utils";

const TONES = {
  success: "bg-success-surface text-success",
  warning: "bg-warning-surface text-warning",
  danger: "bg-destructive-surface text-destructive",
};

/** Where a task stands, at the top of its page. */
export function Notice({
  icon: Icon,
  tone,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  tone: keyof typeof TONES;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div role="status" className="surface flex gap-3 p-4">
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", TONES[tone])}>
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 space-y-0.5 break-words">
        <p className="text-base font-semibold">{title}</p>
        {children}
      </div>
    </div>
  );
}
