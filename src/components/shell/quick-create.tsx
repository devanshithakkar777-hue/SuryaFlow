"use client";

import { ChevronDown, FolderPlus, MessageSquarePlus, Plus, UserPlus } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/** Only what every office role may start. A task is added from its application. */
const ITEMS = [
  { href: "/applications/new", label: "New application", icon: FolderPlus },
  { href: "/customers/new", label: "Add customer", icon: UserPlus },
  { href: "/communications/new", label: "Write a message", icon: MessageSquarePlus },
];

export function QuickCreate() {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button aria-label="Create" className="max-md:size-11 max-md:px-0">
          <Plus aria-hidden />
          <span className="max-md:sr-only">Create</span>
          <ChevronDown className="max-md:hidden" aria-hidden />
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
