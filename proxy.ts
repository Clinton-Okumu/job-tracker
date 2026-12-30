import { NextRequest, NextResponse } from "next/server";

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isSignInPage = pathname.startsWith("/sign-in");
  const isSignUpPage = pathname.startsWith("/sign-up");
  const isAuthPage = isSignInPage || isSignUpPage;
  const isProtectedPage =
    pathname.startsWith("/dashboard") || pathname.startsWith("/assistant");

  if (!isAuthPage && !isProtectedPage) {
    return NextResponse.next();
  }

  try {
    const { getSession } = await import("./lib/auth/auth");
    const session = await getSession();

    if (isAuthPage && session?.user) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }

    if (isProtectedPage && !session?.user) {
      return NextResponse.redirect(new URL("/sign-in", request.url));
    }
  } catch {
    // Allow through if auth check fails in middleware (pages re-check session)
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files with extensions (svg, png, jpg, etc.)
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
