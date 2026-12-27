import { cookies } from "next/headers";
import { BrandMark } from "@/components/brand";
import { SearchInput } from "@/components/search-input";
import { ROLE_LABELS } from "@/modules/identity/roles";
import type { Member } from "@/modules/identity/session";
import { ActionCentreLink } from "@/modules/notifications/components/action-centre-link";
import { BlockedAlert } from "@/modules/tasks/components/blocked-alert";
import { AccountMenu } from "./account-menu";
import { DemoNotice } from "./demo-notice";
import { MobileNav } from "./mobile-nav";
import { OfficeNav } from "./office-nav";
import { SIDEBAR_COOKIE } from "./sidebar-cookie";
import { SidebarFrame } from "./sidebar-frame";
import { SkipLink } from "./skip-link";

export async function OfficeShell({ member, children }: { member: Member; children: React.ReactNode }) {
  const collapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === "collapsed";
  const brand = (
    <div className="flex h-16 shrink-0 items-center gap-2.5 px-5 group-data-[collapsed=true]/sidebar:justify-center group-data-[collapsed=true]/sidebar:px-0">
      <BrandMark className="size-8 shrink-0" />
      <div className="min-w-0 group-data-[collapsed=true]/sidebar:sr-only">
        <p className="leading-5 font-semibold tracking-tight">SuryaFlow</p>
        <p className="truncate text-xs text-muted-foreground" title={member.organisationName}>
          {member.organisationName}
        </p>
      </div>
    </div>
  );
  const account = (
    <AccountMenu
      name={member.fullName}
      email={member.email}
      roleLabel={ROLE_LABELS[member.role]}
      canManageTeam={member.role === "owner"}
    />
  );

  return (
    <div className="min-h-dvh md:flex">
      <SkipLink />
      <SidebarFrame initiallyCollapsed={collapsed}>
        {brand}
        <div className="flex-1 overflow-y-auto px-3 pt-2 pb-4 group-data-[collapsed=true]/sidebar:overflow-visible">
          <OfficeNav isOwner={member.role === "owner"} />
        </div>
        <div className="p-3">{account}</div>
      </SidebarFrame>

      {/* The work area: a lighter sheet lying on the frame. */}
      <div className="min-w-0 flex-1 bg-background md:my-2 md:mr-2 md:rounded-xl md:border">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/95 px-2 backdrop-blur-sm md:gap-4 md:rounded-t-xl md:px-8">
          <MobileNav isOwner={member.role === "owner"} brand={brand} footer={account} />
          <form
            action="/applications"
            role="search"
            aria-label="All applications"
            className="peer min-w-0 flex-1 md:max-w-md"
          >
            <input type="hidden" name="status" value="all" />
            <SearchInput
              name="q"
              aria-label="Search all applications"
              placeholder="Search name, mobile, consumer or SF number"
              className="h-10 border-transparent bg-secondary/60 text-ellipsis hover:border-transparent hover:bg-secondary focus-visible:bg-card md:h-9"
            />
          </form>
          {/* On a phone the search box takes the whole bar while someone types in it. */}
          <div className="ml-auto flex shrink-0 items-center gap-2 max-sm:peer-focus-within:hidden">
            <BlockedAlert />
            <ActionCentreLink />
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
