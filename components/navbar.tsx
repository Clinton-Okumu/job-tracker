import { Suspense } from "react";
import { headers } from "next/headers";
import Link from "next/link";
import AppLogo from "./app-logo";
import SessionNav, { type SessionUser } from "./session-nav";
import { getSession } from "@/lib/auth/auth";

async function getServerUser(): Promise<SessionUser | null> {
  const requestHeaders = await headers();
  const cookie = requestHeaders.get("cookie") ?? "";

  // Skip auth/DB entirely for anonymous visits (the common landing case).
  if (!cookie.includes("better-auth.session_token")) {
    return null;
  }

  const session = await getSession();
  if (!session?.user) return null;

  return {
    name: session.user.name ?? "",
    email: session.user.email ?? "",
  };
}

async function SessionNavLoader() {
  const user = await getServerUser();
  return <SessionNav user={user} />;
}

export default function Navbar() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background pt-[env(safe-area-inset-top,0px)] sm:bg-background/80 sm:backdrop-blur-xl sm:supports-[backdrop-filter]:bg-background/60">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>
      <div className="container mx-auto flex h-14 items-center justify-between gap-2 px-3 sm:h-16 sm:px-6">
        <Link
          href="/"
          className="group flex min-w-0 items-center gap-2 rounded-lg font-bold tracking-tight text-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:gap-2.5"
        >
          <AppLogo className="h-8 w-8 shrink-0 drop-shadow-sm transition-transform motion-safe:group-hover:scale-105 sm:h-9 sm:w-9" />
          <span className="truncate text-base font-bold text-foreground sm:text-lg">
            Job Tracker
          </span>
        </Link>

        <Suspense fallback={<SessionNav user={null} />}>
          <SessionNavLoader />
        </Suspense>
      </div>
    </header>
  );
}
