import { ArrowLeft } from "lucide-react";
import Link from "next/link";

type Props = {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  /** The page this one belongs to. */
  back?: { href: string; label: string };
  /** Shown before the title, such as an avatar. */
  leading?: React.ReactNode;
};

export function PageHeader({ title, description, actions, back, leading }: Props) {
  return (
    <header className="mb-6">
      {back && (
        <Link
          href={back.href}
          className="focus-ring group -ml-1 mb-2 inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-muted-foreground transition-colors hover:text-foreground md:min-h-7"
        >
          <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden />
          {back.label}
        </Link>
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
