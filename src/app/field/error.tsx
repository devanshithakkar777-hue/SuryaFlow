"use client";

import { RouteError, type RouteErrorProps } from "@/components/route-error";

/** Keeps the navigation in place while one page has failed. */
export default function SectionError(props: RouteErrorProps) {
  return <RouteError {...props} />;
}
