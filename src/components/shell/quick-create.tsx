"use client";

import { ChevronDown, FolderPlus, MessageSquarePlus, Plus, UserPlus } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/**
 * Only what every office role may start. A task is added from its application. Phones leave it out: the search
 * box needs the room there, and each list has its own button.
 */
const ITEMS = [
  { href: "/applications/new", label: "New application", icon: FolderPlus },
  { href: "/customers/new", label: "Add customer", icon: UserPlus },
  { href: "/communications/new", label: "Write a message", icon: MessageSquarePlus },
];

export function QuickCreate() {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="max-sm:hidden">
          <Plus aria-hidden />
          Create
          <ChevronDown className="text-muted-foreground" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {ITEMS.map(({ href, label, icon: Icon }) => (
          <DropdownMenuItem key={href} asChild>
            <Link href={href}>
              <Icon aria-hidden />
              {label}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
