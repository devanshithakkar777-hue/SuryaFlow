"use client";

import { ChevronsUpDown, KeyRound, LogOut, UsersRound } from "lucide-react";
import Link from "next/link";
import { startTransition } from "react";
import { Avatar } from "@/components/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeMenuChoice } from "@/components/theme-choice";
import { signOut } from "@/modules/identity/actions";

type Props = { name: string; email: string; roleLabel: string; canManageTeam: boolean };

/** Who is signed in, and what they can do with their account. */
export function AccountMenu({ name, email, roleLabel, canManageTeam }: Props) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        className="flex min-h-12 w-full items-center gap-2.5 rounded-lg px-2 text-left transition-colors outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-secondary group-data-[collapsed=true]/sidebar:justify-center group-data-[collapsed=true]/sidebar:px-0"
      >
        <Avatar name={name} className="bg-primary text-primary-foreground" />
        <span className="min-w-0 flex-1 group-data-[collapsed=true]/sidebar:sr-only">
          <span className="sr-only">Account: </span>
          <span className="block truncate leading-5 font-medium">{name}</span>
          <span className="block truncate text-xs text-muted-foreground">{roleLabel}</span>
        </span>
        <ChevronsUpDown
          className="size-4 shrink-0 text-muted-foreground group-data-[collapsed=true]/sidebar:hidden"
          aria-hidden
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-60">
        <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">{email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings/account">
            <KeyRound aria-hidden />
            Your account
          </Link>
        </DropdownMenuItem>
        {canManageTeam && (
          <DropdownMenuItem asChild>
            <Link href="/settings/team">
              <UsersRound aria-hidden />
              Manage team
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <ThemeMenuChoice className="my-1" />
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => startTransition(() => signOut())}>
          <LogOut aria-hidden />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
