import { SearchX } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";

export default function OfficeNotFound() {
  return (
    <div className="surface">
      <h1 className="sr-only">Page not found</h1>
      <EmptyState
        icon={SearchX}
        title="Page not found"
        action={
          <Button asChild variant="outline">
            <Link href="/overview">Go to the overview</Link>
          </Button>
        }
      >
        The address may be wrong, or the record may not exist in your workspace.
      </EmptyState>
    </div>
  );
}
