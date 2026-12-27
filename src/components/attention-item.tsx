import { ArrowRight, CircleAlert, CircleDot, TriangleAlert, UserRound } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const TONES = {
  danger: { icon: TriangleAlert, name: "Act now", mark: "bg-destructive-surface text-destructive" },
  warning: { icon: CircleAlert, name: "Check soon", mark: "bg-warning-surface text-warning" },
  neutral: { icon: CircleDot, name: "Still to come", mark: "bg-secondary text-muted-foreground" },
} as const;

type Props = {
  tone: keyof typeof TONES;
  /** What happened, such as "Task overdue". */
  title: React.ReactNode;
  /** Why it matters or what it is about. */
  children?: React.ReactNode;
  /** Where the work is done. The label is the next step and starts with a verb. */
  next?: { label: string; href: string };
  /** Who has to act. Null says that nobody is responsible yet. */
  who?: string | null;
  /** More actions, such as "Create task". */
  actions?: React.ReactNode;
};

/**
 * One thing that needs someone: what happened, why, what to do next and who does it. Put items in a
 * `<ul className="divide-y">`. The words come from `assessCase()`, never from the page.
 */
export function AttentionItem({ tone, title, children, next, who, actions }: Props) {
  const { icon: Icon, name, mark } = TONES[tone];
  return (
    <li className="flex gap-3 px-5 py-3.5">
      <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg", mark)}>
        <Icon className="size-4" aria-hidden />
        <span className="sr-only">{name}</span>
      </span>
      <div className="grid min-w-0 flex-1 gap-x-6 gap-y-1.5 md:grid-cols-[minmax(0,1fr)_minmax(0,17rem)]">
        <div className="min-w-0 break-words">
          <p className="font-medium">{title}</p>
          {children && <div className="text-muted-foreground">{children}</div>}
        </div>
        <div className="min-w-0">
          {next && (
            <Link
              href={next.href}
              className="focus-ring group/next inline-flex min-h-11 items-center gap-1.5 rounded-sm font-medium text-primary hover:underline md:min-h-0"
            >
              {next.label}
              <ArrowRight
                className="size-3.5 shrink-0 transition-transform group-hover/next:translate-x-0.5"
                aria-hidden
              />
            </Link>
          )}
          {who !== undefined && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <UserRound className="size-3.5 shrink-0" aria-hidden />
              {who ?? "Nobody is responsible yet"}
            </p>
          )}
          {actions && <div className="mt-2 flex flex-wrap gap-2">{actions}</div>}
        </div>
      </div>
    </li>
  );
}
