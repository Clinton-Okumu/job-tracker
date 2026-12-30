import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAuthPage =
    pathname.startsWith("/sign-in") || pathname.startsWith("/sign-up");
  const isProtectedPage =
    pathname.startsWith("/dashboard") || pathname.startsWith("/assistant");

  if (isProtectedPage && !getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  if (isAuthPage && getSessionCookie(request)) {
    try {
      const { getSession } = await import("./lib/auth/auth");
      const session = await getSession();

      if (session?.user) {
        return NextResponse.redirect(new URL("/dashboard", request.url));
      }
    } catch {
      // Allow through if auth check fails; pages re-check session
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/sign-in",
    "/sign-up",
    "/dashboard/:path*",
    "/assistant/:path*",
  ],
};
