"use client";

import { Briefcase, LayoutDashboard, LogIn, Sparkles, UserPlus } from "lucide-react";
import AppLogo from "./app-logo";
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
import { useSession } from "@/lib/auth/auth-client";
import { usePathname } from "next/navigation";
import { useAIAssistant } from "./ai-assistant";

export default function Navbar() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const { closeChat } = useAIAssistant();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-14 items-center justify-between px-3 sm:h-16 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 font-bold tracking-tight text-foreground transition-opacity hover:opacity-90 group sm:gap-2.5"
        >
          <AppLogo className="h-8 w-8 drop-shadow-sm transition-transform group-hover:scale-105 sm:h-9 sm:w-9" />
          <span className="text-base font-bold text-foreground sm:text-lg">
            Job Tracker
          </span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-3">
          {session?.user ? (
            <>
              <Link href="/dashboard" onClick={closeChat}>
                <Button
                  variant={pathname === "/dashboard" ? "secondary" : "ghost"}
                  size="sm"
                  className="gap-2 font-medium"
                >
                  <LayoutDashboard className="h-4 w-4 text-primary" />
                  <span>Dashboard</span>
                </Button>
              </Link>

              <Link href="/assistant" onClick={closeChat}>
                <Button
                  variant={pathname === "/assistant" ? "secondary" : "ghost"}
                  size="sm"
                  className="gap-2 font-medium"
                  aria-label="AI Assistant"
                >
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span className="hidden sm:inline">AI Assistant</span>
                </Button>
              </Link>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="relative h-8 w-8 gap-2 rounded-full p-0 ring-2 ring-primary/20 transition-all hover:ring-primary/40 sm:h-9 sm:w-auto sm:pr-3"
                  >
                    <Avatar className="h-8 w-8 sm:h-9 sm:w-9">
                      <AvatarFallback className="bg-primary font-semibold text-white text-[11px] sm:text-xs">
                        {session.user.name?.[0]?.toUpperCase() || "U"}
                      </AvatarFallback>
                    </Avatar>
                    <span className="hidden max-w-[10rem] truncate text-sm font-medium text-foreground sm:inline">
                      {session.user.name}
                    </span>
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent className="w-56 mt-2 rounded-xl shadow-xl border-border/80" align="end">
                  <DropdownMenuLabel className="font-normal p-3">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-semibold text-foreground leading-none">
                        {session.user.name}
                      </p>
                      <p className="text-xs text-muted-foreground leading-none truncate">
                        {session.user.email}
                      </p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/dashboard" className="flex items-center gap-2 cursor-pointer">
                      <Briefcase className="h-4 w-4 text-muted-foreground" />
                      <span>My Applications</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <SignOutButton />
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
              <Link href="/sign-in">
                <Button
                  variant="ghost"
                  size="sm"
                  className="font-medium text-muted-foreground hover:text-foreground"
                >
                  <LogIn className="h-4 w-4" />
                  Log In
                </Button>
              </Link>
              <Link href="/sign-up">
                <Button
                  size="sm"
                  className="shadow-sm shadow-primary/20 font-medium"
                >
                  <UserPlus className="h-4 w-4" />
                  Get Started
                </Button>
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
