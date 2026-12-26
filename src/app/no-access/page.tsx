import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { signOut } from "@/modules/identity/actions";
import { getMember } from "@/modules/identity/session";

export const metadata: Metadata = { title: "No access" };

export default async function NoAccessPage() {
  if (await getMember()) redirect("/");
  return (
    <main className="mx-auto max-w-md space-y-3 p-6">
      <h1>Your account has no access</h1>
      <p className="text-muted-foreground">It is not linked to an installer, or an owner has turned it off. Ask your company&apos;s owner.</p>
      <form action={signOut}>
        <Button type="submit">Sign out</Button>
      </form>
    </main>
  );
}
