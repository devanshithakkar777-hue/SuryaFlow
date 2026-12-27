import type { Metadata } from "next";
import { AccountPanel } from "@/components/account-panel";
import { PageHeader } from "@/components/page-header";
import { SignOutButton } from "@/components/shell/sign-out-button";
import { requireMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "Your account" };

export default async function FieldAccountPage() {
  const member = await requireMember(["field"]);
  return (
    <>
      <PageHeader title={member.fullName} description={member.organisationName} actions={<SignOutButton />} />
      {/* The office uses the same panel with smaller controls. */}
      <div className="[&_form_button]:h-12 [&_form_button]:w-full [&_input]:h-12">
        <AccountPanel email={member.email} />
      </div>
    </>
  );
}
