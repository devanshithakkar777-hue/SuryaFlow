import { ROLE_LABELS } from "@/modules/identity/roles";
import type { Member } from "@/modules/identity/session";
import { DemoNotice } from "./demo-notice";
import { MobileNav } from "./mobile-nav";
import { OfficeNav } from "./office-nav";
import { SignOutButton } from "./sign-out-button";
import { SkipLink } from "./skip-link";

export function OfficeShell({ member, children }: { member: Member; children: React.ReactNode }) {
  const signedInAs = (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="truncate font-medium">{member.fullName}</p>
        <p className="truncate text-xs text-muted-foreground">{ROLE_LABELS[member.role]}</p>
      </div>
      <SignOutButton />
    </div>
  );

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[14.5rem_minmax(0,1fr)]">
      <SkipLink />
      <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-card md:flex">
        <div className="border-b px-4 py-3">
          <p className="text-base font-semibold text-primary">SuryaFlow</p>
          <p className="truncate text-xs text-muted-foreground" title={member.organisationName}>
            {member.organisationName}
          </p>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          <OfficeNav />
        </div>
        <div className="border-t p-3">{signedInAs}</div>
      </aside>

      <div className="min-w-0">
        <header className="flex items-center gap-1 border-b bg-card px-2 md:hidden">
          <MobileNav footer={signedInAs} />
          <div className="min-w-0">
            <p className="font-semibold text-primary">SuryaFlow</p>
            <p className="truncate text-xs text-muted-foreground">{member.organisationName}</p>
          </div>
        </header>
        {member.isDemo && <DemoNotice />}
        <main id="content" className="mx-auto max-w-[90rem] p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
