import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md space-y-3 p-6">
      <h1>Page not found</h1>
      <p className="text-muted-foreground">The address may be wrong, or you may not have access to it.</p>
      <Button asChild>
        <Link href="/">Go to your home page</Link>
      </Button>
    </main>
  );
}
