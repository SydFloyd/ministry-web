import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth/session";
import { createSessionToken, setSessionCookie } from "@/lib/auth/session";
import { updateMemberProfile } from "@/lib/auth/member-auth";
import { getPostgresErrorCode } from "@/lib/db/postgres-error";

const MAX_NAME_LENGTH = 120;

function redirectToAccount(request: NextRequest, key: "notice" | "error", code: string) {
  const url = new URL("/account", request.url);
  url.searchParams.set(key, code);
  return NextResponse.redirect(url, { status: 303 });
}

export async function POST(request: NextRequest) {
  const session = await readSessionFromRequest(request);
  if (!session) {
    return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
  }

  const formData = await request.formData();
  const fullName = String(formData.get("fullName") ?? "").trim();

  if (fullName.length > MAX_NAME_LENGTH) {
    return redirectToAccount(request, "error", "name_too_long");
  }

  try {
    const updated = await updateMemberProfile({
      memberId: session.memberId,
      fullName: fullName || null,
    });

    if (!updated) {
      return redirectToAccount(request, "error", "member_not_found");
    }

    let token = "";
    try {
      token = await createSessionToken({
        memberId: updated.id,
        email: updated.email,
        fullName: updated.fullName,
        role: updated.role,
        approvalStatus: updated.approvalStatus,
      });
    } catch {
      return redirectToAccount(request, "error", "auth_config_error");
    }

    const response = redirectToAccount(request, "notice", "account_updated");
    setSessionCookie(response, token);
    return response;
  } catch (error: unknown) {
    const postgresCode = getPostgresErrorCode(error);

    if (postgresCode === "42P01") {
      return redirectToAccount(request, "error", "database_not_initialized");
    }

    if (postgresCode === "42501") {
      return redirectToAccount(request, "error", "database_permission_denied");
    }

    if (error instanceof Error && error.message === "DATABASE_UNAVAILABLE") {
      return redirectToAccount(request, "error", "database_unavailable");
    }

    return redirectToAccount(request, "error", "account_update_failed");
  }
}
