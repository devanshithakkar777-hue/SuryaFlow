import { LogOut, Search } from "lucide-react";
import { cookies } from "next/headers";
import { Avatar } from "@/components/avatar";
import { BrandMark } from "@/components/brand";
import { signOut } from "@/modules/identity/actions";
import { ROLE_LABELS } from "@/modules/identity/roles";
import type { Member } from "@/modules/identity/session";
import { BlockedAlert } from "@/modules/tasks/components/blocked-alert";
import { DemoNotice } from "./demo-notice";
import { MobileNav } from "./mobile-nav";
import { OfficeNav } from "./office-nav";
import { SIDEBAR_COOKIE } from "./sidebar-cookie";
import { SidebarFrame } from "./sidebar-frame";
import { SkipLink } from "./skip-link";

function SignedInAs({ member }: { member: Member }) {
  return (
    <div className="flex items-center gap-2.5 group-data-[collapsed=true]/sidebar:flex-col">
      <Avatar name={member.fullName} className="bg-solar text-sidebar" />
      <div className="min-w-0 flex-1 group-data-[collapsed=true]/sidebar:sr-only">
        <p className="truncate font-medium text-sidebar-foreground">{member.fullName}</p>
        <p className="truncate text-xs text-sidebar-muted">{ROLE_LABELS[member.role]}</p>
      </div>
      <form action={signOut}>
        <button
          type="submit"
          aria-label="Sign out"
          title="Sign out"
          className="flex size-11 items-center justify-center rounded-lg text-sidebar-muted transition-colors outline-none hover:bg-sidebar-active hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-solar md:size-8"
        >
          <LogOut className="size-4" aria-hidden />
        </button>
      </form>
    </div>
  );
}

export async function OfficeShell({ member, children }: { member: Member; children: React.ReactNode }) {
  const collapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === "collapsed";
  const brand = (
    <div className="flex h-14 shrink-0 items-center gap-2.5 px-4 group-data-[collapsed=true]/sidebar:px-[1.125rem]">
      <BrandMark className="size-8 shrink-0" />
      <div className="min-w-0 group-data-[collapsed=true]/sidebar:sr-only">
        <p className="leading-5 font-semibold tracking-tight text-sidebar-foreground">SuryaFlow</p>
        <p className="truncate text-xs text-sidebar-muted" title={member.organisationName}>
          {member.organisationName}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh md:flex">
      <SkipLink />
      <SidebarFrame initiallyCollapsed={collapsed}>
        {brand}
        <div className="flex-1 overflow-y-auto px-3 py-4 group-data-[collapsed=true]/sidebar:overflow-visible">
          <OfficeNav isOwner={member.role === "owner"} />
        </div>
        <div className="border-t border-sidebar-border p-3">
          <SignedInAs member={member} />
        </div>
      </SidebarFrame>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/95 px-2 backdrop-blur-sm md:gap-4 md:px-8">
          <MobileNav brand={brand} footer={<SignedInAs member={member} />} isOwner={member.role === "owner"} />
          <form
            action="/applications"
            role="search"
            aria-label="All applications"
            className="relative min-w-0 flex-1 md:max-w-md"
          >
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input type="hidden" name="status" value="all" />
            <input
              type="search"
              name="q"
              aria-label="Search all applications"
              placeholder="Search name, mobile, consumer or SF number"
              className="h-10 w-full rounded-lg border border-transparent bg-secondary/60 pr-3 pl-9 text-base transition-colors outline-none placeholder:text-muted-foreground hover:bg-secondary focus-visible:border-ring focus-visible:bg-card focus-visible:ring-[3px] focus-visible:ring-ring/25 md:h-9 md:text-sm"
            />
          </form>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <BlockedAlert />
            {member.isDemo && <DemoNotice />}
          </div>
        </header>
        <main id="content" className="mx-auto max-w-[84rem] px-4 py-6 md:px-8 md:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
