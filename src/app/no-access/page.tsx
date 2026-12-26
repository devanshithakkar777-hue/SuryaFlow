import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { signOut } from "@/modules/identity/actions";
import { getMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "No access" };

export default async function NoAccessPage() {
  if (await getMember()) redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-3 p-6">
      <div className="surface flex flex-col items-start gap-3 p-8">
        <BrandMark className="mb-2 size-10" />
      <h1>Your account has no access</h1>
      <p className="text-muted-foreground">It is not linked to an installer, or an owner has turned it off. Ask your company&apos;s owner.</p>
      <form action={signOut}>
        <Button type="submit">Sign out</Button>
      </form>
      </div>
    </main>
  );
}
