import type { Metadata } from "next";
import { requireMember } from "@/modules/identity/session";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Your account" };

export default async function AccountPage() {
  const member = await requireMember();
  return (
    <div className="max-w-sm space-y-5">
      <div>
        <h1>Your account</h1>
        <p className="text-muted-foreground">{member.email}</p>
      </div>
      <PasswordForm />
    </div>
  );
}
