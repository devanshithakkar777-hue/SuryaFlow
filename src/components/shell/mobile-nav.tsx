"use client";

import { Menu } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { OfficeNav } from "./office-nav";

/** Office navigation on small screens. `footer` is rendered on the server and passed in. */
export function MobileNav({ footer }: { footer: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11" aria-label="Open menu">
          <Menu aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 bg-card">
        <SheetHeader>
          <SheetTitle>SuryaFlow</SheetTitle>
          <SheetDescription className="sr-only">Main navigation</SheetDescription>
        </SheetHeader>
        <div className="px-3">
          <OfficeNav onNavigate={() => setOpen(false)} />
        </div>
        <div className="mt-auto border-t p-4">{footer}</div>
      </SheetContent>
    </Sheet>
  );
}
