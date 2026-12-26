import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMember } from "@/modules/identity/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getMember()) redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-5 p-6">
      <div className="space-y-1">
        <p className="font-semibold text-primary">SuryaFlow</p>
        <h1>Sign in to your workspace</h1>
      </div>
      <LoginForm />
      <p className="text-xs text-muted-foreground">
        Accounts are created by your company&apos;s owner. SuryaFlow never asks for National Portal passwords or OTPs.
      </p>
    </main>
  );
}
