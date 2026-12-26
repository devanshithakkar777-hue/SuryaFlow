"use client";

import { Menu } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { OfficeNav } from "./office-nav";

type Props = { brand: React.ReactNode; footer: React.ReactNode; isOwner: boolean };

/** Office navigation on small screens. `brand` and `footer` are rendered on the server and passed in. */
export function MobileNav({ brand, footer, isOwner }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11 md:hidden" aria-label="Open menu">
          <Menu aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 gap-0 border-0 bg-sidebar text-sidebar-foreground">
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <SheetDescription className="sr-only">Main navigation</SheetDescription>
        {brand}
        <div className="flex-1 overflow-y-auto px-3 py-4">
          <OfficeNav isOwner={isOwner} onNavigate={() => setOpen(false)} />
        </div>
        <div className="border-t border-sidebar-border p-3">{footer}</div>
      </SheetContent>
    </Sheet>
  );
}
