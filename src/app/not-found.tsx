import Link from "next/link";
import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-3 p-6">
      <BrandMark className="mb-2 size-10" />
      <h1>Page not found</h1>
      <p className="text-muted-foreground">The address may be wrong, or you may not have access to it.</p>
      <Button asChild>
        <Link href="/">Go to your home page</Link>
      </Button>
    </main>
  );
}
