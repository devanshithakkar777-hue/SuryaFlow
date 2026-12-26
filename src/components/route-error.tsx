"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "./states";

export type RouteErrorProps = { error: Error & { digest?: string }; retry: () => void };

/** Shared body for error.tsx files. The digest matches the entry in the server log. */
export function RouteError({ error, retry }: RouteErrorProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorState
      title="This page could not be loaded"
      reference={error.digest}
      action={<Button onClick={retry}>Try again</Button>}
    >
      Check your connection and try again. If it keeps happening, share the reference with whoever supports your workspace.
    </ErrorState>
  );
}
