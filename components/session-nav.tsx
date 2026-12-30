"use client";

import { LayoutDashboard, LogIn, Sparkles, UserPlus } from "lucide-react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Button } from "./ui/button";
import { useAssistantActions } from "./ai-assistant";

const UserMenu = dynamic(() => import("./user-menu"), { ssr: false });

export interface SessionUser {
  name: string;
  email: string;
}

export default function SessionNav({ user }: { user: SessionUser | null }) {
  const pathname = usePathname();
  const { closeChat } = useAssistantActions();

  return (
    <nav aria-label="Primary" className="flex shrink-0 items-center gap-1 sm:gap-3">
      {user ? (
        <>
          <Button
            asChild
            variant={pathname === "/dashboard" ? "secondary" : "ghost"}
            size="sm"
            className="h-10 w-10 px-0 font-medium sm:h-9 sm:w-auto sm:px-3"
          >
            <Link
              href="/dashboard"
              onClick={closeChat}
              aria-label="Dashboard"
              aria-current={pathname === "/dashboard" ? "page" : undefined}
            >
              <LayoutDashboard className="h-4 w-4 text-primary" />
              <span className="hidden sm:inline">Dashboard</span>
            </Link>
          </Button>

          <Button
            asChild
            variant={pathname === "/assistant" ? "secondary" : "ghost"}
            size="sm"
            className="h-10 w-10 px-0 font-medium sm:h-9 sm:w-auto sm:px-3"
          >
            <Link
              href="/assistant"
              onClick={closeChat}
              aria-label="AI Assistant"
              aria-current={pathname === "/assistant" ? "page" : undefined}
            >
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="hidden sm:inline">AI Assistant</span>
            </Link>
          </Button>

          <UserMenu name={user.name} email={user.email} />
        </>
      ) : (
        <>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="px-2.5 font-medium text-muted-foreground hover:text-foreground sm:px-3"
          >
            <Link href="/sign-in">
              <LogIn className="hidden h-4 w-4 sm:block" />
              Log In
            </Link>
          </Button>
          <Button
            asChild
            size="sm"
            className="px-3 font-medium shadow-sm shadow-primary/20 sm:px-3"
          >
            <Link href="/sign-up">
              <UserPlus className="hidden h-4 w-4 sm:block" />
              Get Started
            </Link>
          </Button>
        </>
      )}
    </nav>
  );
}
