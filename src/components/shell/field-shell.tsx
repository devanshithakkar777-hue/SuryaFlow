import { BrandMark } from "@/components/brand";
import type { Member } from "@/modules/identity/session";
import { Toaster } from "@/components/ui/toast";
import { DemoNotice } from "./demo-notice";
import { FieldNav } from "./field-nav";
import { SkipLink } from "./skip-link";

export function FieldShell({ member, children }: { member: Member; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-background pb-24">
      <SkipLink />
      <header className="sticky top-0 z-10 bg-brand-deep">
        <div className="mx-auto flex h-14 max-w-xl items-center gap-2.5 px-4">
          <BrandMark className="size-8 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="leading-5 font-semibold tracking-tight text-brand-deep-foreground">SuryaFlow</p>
            <p className="truncate text-xs text-brand-deep-muted">{member.organisationName}</p>
          </div>
          {member.isDemo && <DemoNotice />}
        </div>
      </header>
      <main id="content" className="mx-auto max-w-xl px-4 py-5">
        {children}
      </main>
      <FieldNav />
      <Toaster />
    </div>
  );
}
