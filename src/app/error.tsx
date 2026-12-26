"use client";

import { RouteError, type RouteErrorProps } from "@/components/route-error";

export default function RootError(props: RouteErrorProps) {
  return (
    <main className="mx-auto max-w-xl p-6">
      <RouteError {...props} />
    </main>
  );
}
