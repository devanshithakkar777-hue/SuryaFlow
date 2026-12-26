import { ChevronRight } from "lucide-react";
import Link from "next/link";

type Crumb = { href: string; label: string };
type Props = {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  /** The page this one belongs to. */
  back?: Crumb;
  /** The pages above this one, outermost first, when there is more than one. */
  trail?: Crumb[];
  /** Shown before the title, such as an avatar. */
  leading?: React.ReactNode;
};

export function PageHeader({ title, description, actions, back, trail = back ? [back] : [], leading }: Props) {
  return (
    <header className="mb-6">
      {trail.length > 0 && (
        <nav aria-label="Breadcrumb" className="mb-1.5">
          <ol className="-ml-1 flex flex-wrap items-center text-[0.8125rem] text-muted-foreground">
            {trail.map((crumb) => (
              <li key={crumb.href} className="flex items-center">
                <Link
                  href={crumb.href}
                  className="focus-ring inline-flex min-h-11 items-center rounded-sm px-1 underline-offset-4 transition-colors hover:text-foreground hover:underline md:min-h-7"
                >
                  {crumb.label}
                </Link>
                <ChevronRight className="size-3.5" aria-hidden />
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 items-center gap-4">
          {leading}
          <div className="min-w-0 space-y-1">
            <h1>{title}</h1>
            {description && <div className="text-muted-foreground">{description}</div>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
