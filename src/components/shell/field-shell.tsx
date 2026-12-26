import type { Member } from "@/modules/identity/session";
import { DemoNotice } from "./demo-notice";
import { FieldNav } from "./field-nav";
import { SkipLink } from "./skip-link";

export function FieldShell({ member, children }: { member: Member; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh pb-20">
      <SkipLink />
      <header className="border-b bg-card px-4 py-2.5">
        <p className="font-semibold text-primary">SuryaFlow</p>
      </header>
      {member.isDemo && <DemoNotice />}
      <main id="content" className="mx-auto max-w-xl p-4">
        {children}
      </main>
      <FieldNav />
    </div>
  );
}
