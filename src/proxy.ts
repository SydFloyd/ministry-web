import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";

export async function proxy(request: NextRequest) {
  const session = await readSessionFromRequest(request);
  if (!session) {
    const signInUrl = new URL("/sign-in", request.url);
    signInUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(signInUrl);
  }

  if (session.approvalStatus !== "approved") {
    return NextResponse.redirect(new URL("/pending-approval", request.url));
  }

  const isAdminRoute = request.nextUrl.pathname.startsWith("/admin");
  if (isAdminRoute) {
    if (session.role !== "admin") {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/members/:path*",
    "/admin/:path*",
    "/prayer-requests/:path*",
    "/prayer-circle/:path*",
    "/praise/:path*",
    "/bible-trivia/:path*",
    "/encouragement-wall/:path*",
    "/calendar/:path*",
    "/birthdays-anniversaries/:path*",
    "/upcoming-events/:path*",
    "/contact/:path*",
  ],
};
