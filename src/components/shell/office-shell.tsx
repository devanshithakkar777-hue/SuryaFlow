import { cookies } from "next/headers";
import { BrandMark } from "@/components/brand";
import { Toaster } from "@/components/ui/toast";
import { ROLE_LABELS } from "@/modules/identity/roles";
import type { Member } from "@/modules/identity/session";
import { ActionCentreLink } from "@/modules/notifications/components/action-centre-link";
import { BlockedAlert } from "@/modules/tasks/components/blocked-alert";
import { AccountMenu } from "./account-menu";
import { DemoNotice } from "./demo-notice";
import { GlobalSearch } from "./global-search";
import { MobileNav } from "./mobile-nav";
import { OfficeNav } from "./office-nav";
import { QuickCreate } from "./quick-create";
import { SIDEBAR_COOKIE } from "./sidebar-cookie";
import { SidebarFrame } from "./sidebar-frame";
import { SkipLink } from "./skip-link";

export async function OfficeShell({ member, children }: { member: Member; children: React.ReactNode }) {
  const collapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === "collapsed";
  const brand = (
    <div className="flex h-16 shrink-0 items-center gap-3 border-b px-5 group-data-[collapsed=true]/sidebar:justify-center group-data-[collapsed=true]/sidebar:px-0">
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
    <div className="min-h-dvh lg:flex">
      <SkipLink />
      <SidebarFrame initiallyCollapsed={collapsed}>
        {brand}
        <div className="flex-1 overflow-y-auto px-3 pt-3 pb-4 group-data-[collapsed=true]/sidebar:overflow-visible">
          <OfficeNav isOwner={member.role === "owner"} />
        </div>
        <div className="border-t p-3">{account}</div>
      </SidebarFrame>

      <div className="min-w-0 flex-1 bg-background">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b bg-card/95 px-2 backdrop-blur-sm md:gap-4 md:px-6 xl:px-8">
          <MobileNav isOwner={member.role === "owner"} brand={brand} footer={account} />
          <GlobalSearch />
          {/* On a phone the search box takes the whole bar while someone types in it. */}
          <div className="ml-auto flex shrink-0 items-center gap-1 max-sm:peer-focus-within:hidden md:gap-2">
            {member.isDemo && <DemoNotice />}
            <BlockedAlert />
            <ActionCentreLink />
            <QuickCreate />
          </div>
        </header>
        <main id="content" className="mx-auto max-w-[88rem] px-4 py-6 md:px-6 md:py-8 xl:px-8">
          {children}
        </main>
      </div>
      <Toaster />
    </div>
  );
}
