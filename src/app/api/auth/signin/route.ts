import { NextRequest, NextResponse } from "next/server";
import { findMemberForAuth } from "@/lib/auth/member-auth";
import { verifyPassword } from "@/lib/auth/password";
import { createSessionToken, setSessionCookie } from "@/lib/auth/session";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";

function resolvePath(candidate: string, fallback: string) {
  if (candidate.startsWith("/") && !candidate.startsWith("//")) {
    return candidate;
  }

  return fallback;
}

function redirectWithCode(request: NextRequest, code: string, next: string) {
  const url = new URL("/sign-in", request.url);
  url.searchParams.set("error", code);
  if (next) {
    url.searchParams.set("next", next);
  }
  return NextResponse.redirect(url, { status: 303 });
}

export async function POST(request: NextRequest) {
  if (!process.env.DATABASE_URL) {
    return redirectWithCode(request, "database_unavailable", "");
  }

  const formData = await request.formData();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const requestedNext = String(formData.get("next") ?? "");

  if (!email || !password) {
    return redirectWithCode(request, "missing_credentials", requestedNext);
  }

  let member = null;
  try {
    member = await findMemberForAuth(email);
  } catch (error: unknown) {
    const postgresCode = getPostgresErrorCode(error);

    if (postgresCode === "42P01") {
      return redirectWithCode(request, "database_not_initialized", requestedNext);
    }

    if (postgresCode === "42501") {
      return redirectWithCode(request, "database_permission_denied", requestedNext);
    }

    return redirectWithCode(request, "database_unavailable", requestedNext);
  }

  if (!member) {
    return redirectWithCode(request, "invalid_credentials", requestedNext);
  }

  const passwordIsValid = await verifyPassword(password, member.passwordHash);
  if (!passwordIsValid) {
    return redirectWithCode(request, "invalid_credentials", requestedNext);
  }

  let token = "";
  try {
    token = await createSessionToken({
      memberId: member.id,
      email: member.email,
      fullName: member.fullName,
      role: member.role,
      approvalStatus: member.approvalStatus,
    });
  } catch {
    return redirectWithCode(request, "auth_config_error", requestedNext);
  }

  const defaultDestination =
    member.approvalStatus === "approved"
      ? member.role === "admin"
        ? "/admin"
        : "/"
      : "/pending-approval";

  const destination =
    member.approvalStatus === "approved"
      ? resolvePath(requestedNext, defaultDestination)
      : "/pending-approval";

  const response = NextResponse.redirect(new URL(destination, request.url), {
    status: 303,
  });
  setSessionCookie(response, token);
  return response;
}
