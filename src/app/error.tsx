"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto max-w-md space-y-3 p-6">
      <h1>This page could not be loaded</h1>
      <p className="text-muted-foreground">Nothing was changed. Try again, or sign out and back in if it keeps happening.</p>
      {error.digest && <p className="font-mono text-xs text-muted-foreground">Reference {error.digest}</p>}
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
