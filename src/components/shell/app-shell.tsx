import Link from "next/link";
import { Button } from "@/components/ui/button";
import { signOut } from "@/modules/identity/actions";
import { ROLE_LABELS } from "@/modules/identity/roles";
import type { Member } from "@/modules/identity/session";
import { NAV_ITEMS } from "./nav";
import { NavLinks } from "./nav-links";

export function AppShell({ member, children }: { member: Member; children: React.ReactNode }) {
  const items = NAV_ITEMS.filter((item) => item.roles.includes(member.role)).map(({ href, label }) => ({ href, label }));
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[13rem_1fr]">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-card focus:p-2">
        Skip to content
      </a>
      <header className="flex flex-col gap-2 border-b bg-card p-3 md:sticky md:top-0 md:h-dvh md:gap-4 md:border-r md:border-b-0">
        <div className="flex items-baseline justify-between gap-3 px-1 md:block">
          <p className="font-semibold text-primary">SuryaFlow</p>
          <p className="truncate text-xs text-muted-foreground">{member.organisationName}</p>
        </div>
        <NavLinks items={items} />
        <div className="flex items-center justify-between gap-2 border-t pt-2 md:mt-auto md:block md:space-y-2">
          <Link
            href="/account"
            className="block min-w-0 rounded-md px-1 py-1 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="block truncate font-medium">{member.fullName}</span>
            <span className="block text-xs text-muted-foreground">{ROLE_LABELS[member.role]}</span>
          </Link>
          <form action={signOut}>
            <Button type="submit" variant="outline" size="sm">
              Sign out
            </Button>
          </form>
        </div>
      </header>
      <main id="content" className="min-w-0 p-4 md:p-6">
        {children}
      </main>
    </div>
  );
}
