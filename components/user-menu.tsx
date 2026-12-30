"use client";

import { Briefcase } from "lucide-react";
import Link from "next/link";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Avatar, AvatarFallback } from "./ui/avatar";
import SignOutButton from "./sign-out-btn";
import { useAssistantActions } from "./ai-assistant";

export default function UserMenu({
  name,
  email,
}: {
  name: string;
  email: string;
}) {
  const { closeChat } = useAssistantActions();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          aria-label="Account menu"
          className="relative h-10 w-10 gap-2 rounded-full p-0 ring-2 ring-primary/20 transition-all hover:ring-primary/40 sm:h-9 sm:w-auto sm:pr-3"
        >
          <Avatar className="h-10 w-10 sm:h-9 sm:w-9">
            <AvatarFallback className="bg-primary font-semibold text-white text-[11px] sm:text-xs">
              {name?.[0]?.toUpperCase() || "U"}
            </AvatarFallback>
          </Avatar>
          <span className="hidden max-w-[10rem] truncate text-sm font-medium text-foreground sm:inline">
            {name}
          </span>
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        className="mt-2 w-56 rounded-xl border-border/80 shadow-xl"
        align="end"
      >
        <DropdownMenuLabel className="p-3 font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-semibold leading-none text-foreground">
              {name}
            </p>
            <p className="truncate text-xs leading-none text-muted-foreground">
              {email}
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link
            href="/dashboard"
            onClick={closeChat}
            className="flex cursor-pointer items-center gap-2"
          >
            <Briefcase className="h-4 w-4 text-muted-foreground" />
            <span>My Applications</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <SignOutButton />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
