import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth/session";

function handleSignOut(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/sign-in?notice=signed_out", request.url), {
    status: 303,
  });
  clearSessionCookie(response);
  return response;
}

export async function GET(request: NextRequest) {
  return handleSignOut(request);
}

export async function POST(request: NextRequest) {
  return handleSignOut(request);
}
